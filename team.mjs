import {workflow,parsePlan,overlap} from './workflow.mjs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {runPet,db} from './pet.mjs'
import {ledger} from './budget.mjs'
import {orca} from './orca.mjs'

const names=['Mochi','Pip','Momo']
const sql=s=>db.prepare(s)
db.exec(`CREATE TABLE IF NOT EXISTS team_runs(
  run_id TEXT PRIMARY KEY REFERENCES runs, phase TEXT NOT NULL, issue TEXT, finished INTEGER,
  owner INTEGER NOT NULL, request_id TEXT UNIQUE NOT NULL
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS one_active_team ON team_runs((1)) WHERE finished IS NULL;
CREATE TABLE IF NOT EXISTS team_steps(
  run_id TEXT NOT NULL, step TEXT NOT NULL, actor TEXT NOT NULL, title TEXT NOT NULL,
  working_at INTEGER, responded_at INTEGER, usage INTEGER, issue TEXT,
  PRIMARY KEY(run_id,step), FOREIGN KEY(run_id,step) REFERENCES tasks
) STRICT;`)

export function currentTeam(){
  const run=sql(`SELECT r.id,r.objective,r.created_at AS started,r.orca_run_id AS native,
     t.phase,t.issue,t.finished,t.owner FROM team_runs t JOIN runs r ON r.id=t.run_id
     ORDER BY r.created_at DESC LIMIT 1`).get()
  if(!run)return null
  if(!run.finished){
    try{process.kill(run.owner,0)}catch(e){
      if(e.code==='ESRCH')fail(run.id,'服务中断，先核对 Orca 中的任务。本轮不会自动重发。')
      return e.code==='ESRCH'?currentTeam():null
    }
  }
  delete run.owner
  run.steps=sql(`SELECT s.step,s.actor,s.title,s.working_at AS working,s.responded_at AS responded,
    s.usage,s.issue,t.state,t.result_summary AS output,t.orca_task_id AS native,
    a.started_at AS started,a.ended_at AS ended
    FROM team_steps s JOIN tasks t ON t.run_id=s.run_id AND s.step=t.id
    LEFT JOIN attempts a ON a.run_id=s.run_id AND a.task_id=s.step
    WHERE s.run_id=? ORDER BY s.rowid`).all(run.id)
  run.overlap=overlap(run.steps.filter(s=>['pip','momo'].includes(s.step)))
  return run
}
function fail(id,issue){
  sql("UPDATE team_runs SET phase='failed',issue=?,finished=? WHERE run_id=?").run(issue,Date.now(),id)
}
const native=(verb,...args)=>orca('orchestration',verb,...args)
export function startTeam(goal,key=randomUUID(),adopt=null){
  if(typeof goal!=='string'||!goal.trim()||goal.length>800)throw Error('请输入 1–800 字的协作目标')
  if(!process.env.ORCA_TERMINAL_HANDLE)throw Error('请在 Orca 终端运行 npm start')
  if(currentTeam()?.finished===null)throw Error('已有小队在工作')
  if(sql('SELECT 1 FROM team_runs WHERE request_id=?').get(key))throw Error('请求已登记')
  const budget=ledger(db)
  const pets={}
  for(const name of names){
    const pet=sql('SELECT s.id,s.pet_id FROM sessions s JOIN pets p ON p.id=s.pet_id WHERE p.name=? COLLATE NOCASE AND s.ended_at IS NULL ORDER BY s.started_at DESC LIMIT 1').get(name)
    if(!pet)throw Error('请先领养 '+name)
    budget.sync(pet.id)
    const view=budget.view(pet.pet_id)
    if(view.pending||view.remaining<35000)throw Error(name+' 需要至少 35,000 可用预算，请先同步或喂食')
    pets[name]=pet
  }
  const id=randomUUID()
  db.exec('BEGIN IMMEDIATE')
  try {
    sql('INSERT INTO runs VALUES(?,NULL,?,?,?)').run(id,pets.Mochi.id,goal,Date.now())
    sql("INSERT INTO team_runs VALUES(?,'planning',NULL,NULL,?,?)").run(id,process.pid,key)
    db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  const phase=value=>sql('UPDATE team_runs SET phase=? WHERE run_id=?').run(value,id)
  async function execute(){
    const run=adopt?.runId || (await native('run-create','--objective',goal)).runId
    if(!run)throw Error('Orca 未返回 Run ID')
    console.log('Orca Run',run)
    sql('UPDATE runs SET orca_run_id=? WHERE id=?').run(run,id)
    const call=(verb,...args)=>native(verb,'--run',run,...args)
    const refs={}
    const step=async (key,who,title,deps,prompt)=>{
      const pet=pets[who]
      const attempt=randomUUID()
      sql("INSERT INTO tasks(run_id,id,spec) VALUES(?,?,?)").run(id,key,prompt)
      sql('INSERT INTO team_steps(run_id,step,actor,title) VALUES(?,?,?,?)').run(id,key,who,title)
      for(const dep of deps)sql('INSERT INTO dependencies VALUES(?,?,?)').run(id,key,dep)
      let output
      try{
        const tid=key==='plan'&&adopt?adopt.taskId:(await call('task-create','--task-title',who+' · '+title,
          '--spec',prompt,...(deps.length?['--deps',JSON.stringify(deps.map(d=>refs[d]))]:[]))).taskId
        if(!tid)throw Error('Orca 未返回任务 ID')
        refs[key]=tid
        sql('UPDATE tasks SET orca_task_id=? WHERE run_id=? AND id=?').run(tid,id,key)
        const ready=await call('task-list','--ready')
        if(!ready.tasks.some(t=>t.id===tid))throw Error('Orca 任务未就绪 '+tid)
        if(!sql('SELECT id FROM sessions WHERE id=? AND ended_at IS NULL').get(pet.id))throw Error('会话已切换')
        const before=budget.view(pet.pet_id).used
        sql('INSERT INTO attempts(id,run_id,task_id,session_id,started_at) VALUES(?,?,?,?,?)').run(attempt,id,key,pet.id,Date.now())
        sql("UPDATE tasks SET state='running' WHERE run_id=? AND id=?").run(id,key)
        console.log(who,title,tid)
        output=await runPet('talk',who,prompt,state=>{
          if(state==='working')sql('UPDATE team_steps SET working_at=coalesce(working_at,?) WHERE run_id=? AND step=?').run(Date.now(),id,key)
          if(state==='done')sql('UPDATE team_steps SET responded_at=? WHERE run_id=? AND step=?').run(Date.now(),id,key)
        })
        if(!output?.trim())throw Error('未收到可用回复')
        sql('UPDATE tasks SET result_summary=? WHERE run_id=? AND id=?').run(output,id,key)
        sql('UPDATE team_steps SET usage=? WHERE run_id=? AND step=?').run(budget.view(pet.pet_id).used-before,id,key)
        if(key==='plan')parsePlan(output)
        await call('task-update','--id',tid,'--status','completed','--result',output)
        sql("UPDATE tasks SET state='done' WHERE run_id=? AND id=?").run(id,key)
        return output
      }catch(e){
        sql("UPDATE tasks SET state='failed' WHERE run_id=? AND id=?").run(id,key)
        sql('UPDATE team_steps SET issue=? WHERE run_id=? AND step=?').run(e.message,id,key)
        if(refs[key]&&!output)await call('task-update','--id',refs[key],'--status','failed','--result','TokenGotchi: incomplete').catch(()=>{})
        throw Error(who+' · '+title+' · '+e.message)
      }finally{
        sql('UPDATE attempts SET ended_at=? WHERE id=?').run(Date.now(),attempt)
      }
    }
    const answer=await workflow(goal,phase,step)
    sql("UPDATE team_runs SET phase='done',finished=? WHERE run_id=?").run(Date.now(),id)
    return answer
  }
  return execute().catch(e=>{fail(id,e.message);throw e})
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  try {
    const [goal,runId,taskId]=process.argv.slice(2)
    if(runId){
      const {tasks}=await native('task-list','--run',runId,'--ready')
      if(!tasks.some(t=>t.id===taskId&&t.title==='Mochi · 分配任务'))throw Error('没有可复用的分工任务')
    }
    console.log(await startTeam(goal,randomUUID(),runId?{runId,taskId}:null))
  }catch(e){console.error(e.message);process.exitCode=1}
}

// Explicit one-click allocation. Grant only the shortfall, never a provider purchase.
export function prepareTeam(key){
  const b=ledger(db)
  const members=names.map(name=>{
    const pet=sql('SELECT p.id,s.id AS sid FROM pets p JOIN sessions s ON s.pet_id=p.id WHERE p.name=? AND s.ended_at IS NULL ORDER BY s.started_at DESC LIMIT 1').get(name)
    if(!pet)throw Error('先领养 '+name)
    b.sync(pet.sid)
    return pet.id
  })
  db.exec('BEGIN IMMEDIATE')
  try{
    const meals=members.map(id=>{
      const {pending,remaining}=b.view(id)
      if(pending)throw Error('有成员用量待同步，请先同步')
      return Math.max(0,Math.ceil((40000-remaining)/5000)*5000)
    })
    const deficit=meals.reduce((a,b)=>a+b,0)-b.pantry()
    if(deficit>0)b.grant(deficit,'team:'+key)
    meals.forEach((n,i)=>{
      if(n)sql("INSERT INTO budget_events(event_id,kind,pet_id,food,tokens,created_at) VALUES(?,'feed',?,'team',?,?)")
        .run('team:'+key+':'+i,members[i],n,Date.now())
    })
    db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
}
