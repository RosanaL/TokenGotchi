import {profileStore,initial,validate} from './profiles.mjs'
import {checkModel} from './models.mjs'
import {createHash} from 'node:crypto'
import {ledger,minimum,capacity} from './budget.mjs'
import {setTimeout as sleep} from 'node:timers/promises'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {router} from './router.mjs'
import {orca,desktopWorkspace,personalData} from './orca.mjs'

const dir=desktopWorkspace||fileURLToPath(new URL('.',import.meta.url)).replace(/\/$/,'')

const root=personalData||join(dir,'.tokengotchi')
const translations=(()=>{try{return JSON.parse(readFileSync(join(root,'english.json'),'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;return {}}})()
export function displayText(value){
  return value && translations[createHash('sha256').update(value).digest('hex')] || value
}
process.umask(0o077)
mkdirSync(root,{recursive:true})
export const db=new DatabaseSync(join(root,'pets.sqlite'))
db.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON; PRAGMA busy_timeout=5000')
const stmt=sql=>db.prepare(sql)
if (!stmt('PRAGMA user_version').get().user_version) {
  db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS pet_unique_name ON pets(name COLLATE NOCASE)")
stmt("INSERT OR IGNORE INTO workspace VALUES (1,'local',?,'TokenGotchi')").run('path:'+dir)
export const profiles=profileStore(db)
export const api=router(db)
function transaction(fn){
  db.exec('BEGIN IMMEDIATE')
  try {fn(); db.exec('COMMIT')} catch(e){ db.exec('ROLLBACK'); throw e }
}
async function hatch(name,model,profile){
  const agent=profile?.agent||'codex'
  const id=randomUUID()
  stmt("INSERT INTO pets(id,name,species,role,default_agent,default_model,created_at) VALUES(?,?,?,'developer',?,?,?)")
    .run(id,name,name==='Pip'?'seal':name==='Momo'?'rabbit':'cat',agent,model,Date.now())
  let sid
  try {
    if(profile)profiles.save(id,profile)
    sid=await api.launch(model,dir,agent)
  }
  catch(e){stmt('DELETE FROM pets WHERE id=?').run(id); throw e}
  console.log(agent,'session:',sid)
  stmt("INSERT INTO sessions(id,pet_id,orca_session_id,worktree,agent,model,started_at) VALUES(?,?,?,?,?,?,?)")
    .run(sid,id,agent==='codex'?sid:null,dir,agent,model,Date.now())
  if(agent!=='codex')return
  try {await orca('chat','rename','--session',sid,'--name',(profile?.nickname||name)+' · TokenGotchi')}
  catch(e){console.warn('Rename skipped:',e.message)}
}
export async function runPet(action,name,...args){
  if(stmt('SELECT orca_workspace FROM workspace').get().orca_workspace!=='path:'+dir)
    throw Error('Wrong workspace')
  const budget=ledger(db)
  if(action==='grant'||action==='pantry'){
    if(action==='grant') budget.grant(Number(name),args[0])
    console.log('Pantry',budget.pantry(),'tokens')
    return
  }
  if(!['hatch','talk','status','history','feed','stats','renew','customize'].includes(action) || !name?.trim() || name!==name.trim())
    throw Error('node pet.mjs hatch|talk|status|history|stats|feed NAME ... | grant N | pantry')
  let changes
  if(action==='customize'||(action==='hatch'&&typeof args[0]==='object')){
    const roster=profiles.roster()
    const current=roster[name]
    if(action==='hatch'&&current)throw Error('Already adopted.')
    if(action==='customize'&&!current)throw Error('Adopt this pet first.')
    changes=validate(name,args[0],Object.entries(roster).filter(([k])=>k!==name).map(([,p])=>p.nickname))
    const launch=await checkModel(current,{...args[0],...changes})
    if(current&&launch)action='renew'
  }
  if(action==='hatch') await hatch(name,changes?.model||args[0]||'gpt-6.3-astra',changes)
  const pet=stmt('SELECT p.id AS petId,p.name,p.role,s.agent,s.model,s.id FROM pets p JOIN sessions s ON s.pet_id=p.id WHERE p.name=? COLLATE NOCASE AND s.ended_at IS NULL ORDER BY s.started_at DESC LIMIT 1').get(name)
  if(!pet) throw Error('Pet not found: '+name)
  const {id}=pet
  const profile=changes||profiles.read(name,pet.petId)
  if(changes&&action!=='hatch'&&(pet.model!==args[0].previous||pet.agent!==(args[0].previousAgent||'codex')))throw Error('Session changed. Reopen this card.')
  if(action==='customize'){
    profiles.save(pet.petId,profile)
    return
  }
  // A delayed counter for a finished development chat must be recoverable via Sync.
  if(['stats','status'].includes(action)){
    const stale=stmt('SELECT s.id FROM sessions s JOIN meters m ON s.id=m.session_id WHERE pet_id=? AND ended_at IS NOT NULL AND m.pending=1').all(pet.petId)
    for(const session of stale)budget.sync(session.id)
  }
  if(action==='renew'){
    const current=await api.read(id)
    if(['working','blocked','waiting'].includes(current.state)) throw Error('Finish the current task in Orca first')
    budget.sync(id)
    if(budget.view(pet.petId).pending)throw Error('Sync pending usage first.')
    const model=changes?.model||pet.model
    const agent=changes?.agent||pet.agent
    const sid=await api.launch(model,dir,agent)
    transaction(()=>{
      if(!stmt('UPDATE sessions SET ended_at=? WHERE id=? AND ended_at IS NULL').run(Date.now(),id).changes)
        throw Error('Session changed')
      stmt("INSERT INTO sessions(id,pet_id,orca_session_id,worktree,agent,model,started_at) VALUES(?,?,?,?,?,?,?)")
        .run(sid,pet.petId,agent==='codex'?sid:null,dir,agent,model,Date.now())
      if(changes){
        profiles.save(pet.petId,changes)
        stmt('UPDATE pets SET default_agent=?,default_model=? WHERE id=?').run(agent,model,pet.petId)
      }
      stmt('INSERT INTO meters VALUES(?,NULL,0,0,0)').run(sid)
    })
    if(agent==='codex')await orca('chat','rename','--session',sid,'--name',profile.nickname+' · Treehouse').catch(()=>{})
    return
  }
  const display=()=>{
    const v=budget.view(pet.petId)
    console.log(pet.name, v.pending?'Sync pending':v.hungry?'Hungry':'Ready',
      '· Hunger',v.hunger+'%', '· Bowl',v.remaining+'/'+capacity,
      '· Used',v.used,'· Pantry',v.available,'tokens')
  }
  if(action==='feed'||action==='stats'||action==='talk'){
    const delta=budget.sync(id)
    if(delta) console.log('Usage synced',delta,'tokens')
    if(action==='feed') console.log('Fed',args[0],'+'+budget.feed(pet.petId,args[0],args[1]))
    display()
    if(action!=='talk') return
  }
  let previous
  function observe(s){
    const now=Date.now()
    transaction(()=>{
      stmt(`INSERT INTO session_status(session_id,state,tool_name,attention_reason,observed_at)
        VALUES(?,?,?,?,?) ON CONFLICT(session_id) DO UPDATE SET state=excluded.state,
        tool_name=excluded.tool_name,attention_reason=excluded.attention_reason,observed_at=excluded.observed_at`)
        .run(id,['idle','unknown','error'].includes(s.state)?null:s.state,s.tool,s.reason,now)
      // This Orca version supplies no message IDs. Mirror its rolling window only.
      stmt("DELETE FROM messages WHERE session_id=? AND source_id LIKE 'window:%'").run(id)
      const add=stmt('INSERT INTO messages VALUES(?,?,?,?,?,?)')
      s.entries.forEach((e,i)=>{
        if(e.kind==='message' && ['user','assistant','system','tool'].includes(e.role) && e.text)
          add.run(id+':'+i,id,'window:'+i,e.role,e.text,now)
      })
    })
    if(previous!==s.state) console.log(pet.name+' · '+s.state,s.tool||'',s.reason||'')
    previous=s.state
  }
  if(action==='talk'){
    const monitor=typeof args.at(-1)==='function'?args.pop():null
    const text=args.join(' ').trim()
    if(!text) throw Error('Empty message')
    // SQLite releases this separate local mutex on process exit.
    const lock=new DatabaseSync(join(root,'talk-'+pet.petId+'.sqlite'))
    try {
      lock.exec('BEGIN IMMEDIATE')
      budget.sync(id)
      budget.check(pet.petId)
      const before=budget.counter(id)
      try {
        const reply=await api.talk(id,'You are '+profile.nickname+', the TokenGotchi '+profile.shape+' ('+profile.agentName+') developer. Reply in English.\nUser: '+text,s=>{observe(s);monitor?.(s.state)},monitor?240000:120000,{history:!monitor})
        if(pet.agent==='codex')budget.pending(id,before)
        if(isCli) console.log(reply)
        return reply
      } finally {
        let delta=budget.sync(id)
        for(let i=0;!delta && budget.view(pet.petId).pending && i<12;i++){
          await sleep(400)
          delta=budget.sync(id)
        }
        if(delta) console.log('Usage synced',delta,'tokens')
        display()
      }
    } finally {lock.close()}
  } else {
    observe(await api.read(id))
    if(action!=='history'){
      try {budget.sync(id); display()} catch(e){console.warn('Usage sync failed:',e.message)}
    }
    if(action==='history') for(const row of stmt('SELECT author,body FROM messages WHERE session_id=? ORDER BY rowid').all(id))
      console.log(row.author+':',displayText(row.body))
  }
}

export function tokenHistory(name){
  const pet=stmt('SELECT id FROM pets WHERE name=? COLLATE NOCASE').get(name)
  if(!pet)throw Error('Adopt this pet first.')
  return ledger(db).history(pet.id,dir)
}

export function room(names){
  const budget=ledger(db)
  return names.map(name=>{
    const pet=stmt(`SELECT p.id AS petId,s.id,s.agent,s.model,t.state,t.attention_reason AS reason
      FROM pets p JOIN sessions s ON s.pet_id=p.id LEFT JOIN session_status t ON t.session_id=s.id
      WHERE p.name=? COLLATE NOCASE AND s.ended_at IS NULL ORDER BY s.started_at DESC LIMIT 1`).get(name)
    if(!pet)return {name,...initial(name),agent:'codex',available:budget.pantry()}
    const messages=stmt("SELECT author,body,agent,model,session_id<>? AS archived FROM messages JOIN sessions ON session_id=sessions.id WHERE pet_id=? AND author IN ('user','assistant') ORDER BY started_at,messages.rowid").all(pet.id,pet.petId)
    for(const m of messages) m.body=displayText(m.body).replace(/^You are [^\n]+ developer\. Reply in English\.\nUser: /,'')
    return {name,...profiles.read(name,pet.petId),agent:pet.agent,active:true,model:pet.model,state:pet.state,reason:pet.reason,messages,
      ...budget.view(pet.petId),capacity,minimum}
  })
}
const isCli=process.argv[1]===fileURLToPath(import.meta.url)
if(isCli) try {await runPet(...process.argv.slice(2))} catch(e){console.error(e.message);process.exitCode=1} finally {db.close()}
