import {DatabaseSync} from 'node:sqlite'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

export const foods = new Map([['berry',5000],['onigiri',25000],['bento',50000]])
export const minimum = 16000
export const capacity = 50000

function lookup(path,sql,id){
  const db=new DatabaseSync(path,{readOnly:true})
  try {return db.prepare(sql).get(id)} finally {db.close()}
}

// Private local formats, checked on Orca 1.4.309. Do not guess by timestamps or cwd.
export function readUsage(id){
  const path=join(homedir(),'Library/Application Support/Orca/agent-session-domain.db')
  const record=lookup(path,`SELECT adopted_native_id AS thread,
    json_extract(record_json,'$.accountHome.path') AS home,
    json_type(record_json,'$.lastTurn') AS lastTurn
    FROM agent_session_records WHERE session_id=? AND json_extract(record_json,'$.provider')='codex'`,id)
  if(!record) throw Error('Orca session missing. Usage unavailable.')
  if(!record.thread && !record.lastTurn) return {thread:null,total:0}
  if(!record.thread || !record.home) throw Error('Waiting for Codex session')
  const row=lookup(join(record.home,'state_5.sqlite'),'SELECT tokens_used AS total FROM threads WHERE id=?',record.thread)
  if(!row) throw Error('Waiting for Codex usage sync')
  return {thread:record.thread,total:row.total}
}

export function ledger(db){
  db.exec(`CREATE TABLE IF NOT EXISTS meters(
    session_id TEXT PRIMARY KEY REFERENCES sessions, thread TEXT UNIQUE,
    baseline INTEGER NOT NULL, total INTEGER NOT NULL CHECK(total>=baseline),
    pending INTEGER NOT NULL DEFAULT 0
  ) STRICT`)
  const stmt=sql=>db.prepare(sql)
  const event=(key,kind,pet,session,food,n)=>{
    if(!Number.isSafeInteger(n)||n<=0) throw Error('Budget must be a positive integer')
    stmt('INSERT INTO budget_events VALUES(?,?,?,?,?,?,?)').run(key,kind,pet,session,food,n,Date.now())
  }
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE')
    try {const r=fn();db.exec('COMMIT');return r}
    catch(e){db.exec('ROLLBACK');throw e}
  }
  function charge(id,tokens,turn){
    return atomic(()=>{
      const old=stmt("SELECT total FROM meters JOIN sessions ON sessions.id=session_id WHERE session_id=? AND agent IN ('claude','gemini')").get(id)
      if(!old||!Number.isSafeInteger(tokens)||tokens<=0)throw Error('Missing provider token usage. Check the account before retrying.')
      event('direct:'+turn,'usage',null,id,null,tokens)
      stmt('UPDATE meters SET total=total+? WHERE session_id=?').run(tokens,id)
    })
  }
  function sync(id,read=readUsage){
    const session=stmt('SELECT agent FROM sessions WHERE id=?').get(id)
    if(['claude','gemini'].includes(session?.agent)){
      stmt('INSERT OR IGNORE INTO meters VALUES(?,NULL,0,0,0)').run(id)
      return 0
    }
    return atomic(()=>{
      const {thread,total}=read(id)
      if(!Number.isSafeInteger(total)||total<0) throw Error('Invalid usage')
      const old=stmt('SELECT * FROM meters WHERE session_id=?').get(id)
      if(!old){
        stmt('INSERT INTO meters VALUES(?,?,?,?,0)').run(id,thread,total,total)
        return 0
      }
      if((old.thread && old.thread!==thread)||total<old.total)
        throw Error('Codex thread changed or counter decreased. Check before sending.')
      const delta=total-old.total
      if(delta) event('usage:'+id+':'+total,'usage',null,id,null,delta)
      stmt('UPDATE meters SET thread=?,total=?,pending=CASE WHEN ?>0 THEN 0 ELSE pending END WHERE session_id=?')
        .run(thread,total,delta,id)
      return delta
    })
  }
  const pantry=()=>stmt('SELECT available FROM pantry').get().available
  function view(pet){
    const {remaining}=stmt('SELECT remaining FROM pet_balances WHERE pet_id=?').get(pet)
    const {used,pending}=stmt(`SELECT coalesce(sum(total-baseline),0) used,coalesce(max(pending),0) pending
      FROM meters JOIN sessions ON sessions.id=session_id WHERE pet_id=?`).get(pet)
    const hunger=Math.round(100*(1-Math.max(0,Math.min(1,remaining/capacity))))
    return {remaining,hunger,used,pending,available:pantry(),hungry:remaining<minimum}
  }
  // Team turns share the social chat. Separate only by the recorded worktree.
  function history(pet,home){
    const rows=stmt(`SELECT b.rowid AS seq,b.food,b.tokens,b.created_at AS time,s.agent,s.model,
      CASE WHEN b.kind='feed' THEN 'fed' WHEN s.worktree=? THEN 'social' ELSE 'dev' END AS groupName
      FROM budget_events b LEFT JOIN sessions s ON b.session_id=s.id
      WHERE coalesce(b.pet_id,s.pet_id)=? ORDER BY b.rowid DESC`)
    const totals={fed:0,social:0,dev:0}
    const events=[]
    for(const row of rows.iterate(home,pet)){
      totals[row.groupName]+=row.tokens
      if(events.length<30)events.push(row)
    }
    return {totals,events}
  }
  function feed(pet,food,key=randomUUID()){
    const n=foods.get(food)
    if(!n) throw Error('Choose berry, onigiri or bento')
    return atomic(()=>{
      if(view(pet).remaining+n>capacity) throw Error('Bowl capacity exceeded. Pick a smaller snack.')
      event(key,'feed',pet,null,food,n)
      return n
    })
  }
  function check(pet){
    const v=view(pet)
    if(v.pending) throw Error('Usage sync pending. Message not sent.')
    if(v.hungry) throw Error('Feed me first! Message not sent. Minimum budget: '+minimum)
  }
  return {sync,charge,view,history,feed,pantry,check,
    grant:(n,key=randomUUID())=>event(key,'grant',null,null,null,n),
    counter:id=>stmt('SELECT total FROM meters WHERE session_id=?').get(id).total,
    pending:(id,before)=>stmt('UPDATE meters SET pending=1 WHERE session_id=? AND total=?').run(id,before)}
}
