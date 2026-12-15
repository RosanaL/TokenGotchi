import {randomUUID} from 'node:crypto'
import {createAdapter} from './orca.mjs'
import {ledger} from './budget.mjs'
import {claudeTurn,googleTurn} from './providers.mjs'

// Direct sessions have local IDs only. A session always keeps its original provider.
export function router(db,orca=createAdapter(),direct={claude:claudeTurn,gemini:googleTurn}){
  const budget=ledger(db)
  const lookup=db.prepare('SELECT agent,model FROM sessions WHERE id=?')
  const turns=db.prepare("SELECT author AS role,body AS text FROM messages WHERE session_id=? AND author IN ('user','assistant') ORDER BY rowid DESC LIMIT 12")
  const active=new Set()
  const session=id=>{
    const s=lookup.get(id)
    if(!s||!(s.agent==='codex'||Object.hasOwn(direct,s.agent)))throw Error('Unknown session provider.')
    return s
  }
  async function launch(model,dir,agent='codex'){
    if(agent==='codex')return orca.launch(model,dir)
    if(!Object.hasOwn(direct,agent))throw Error('Unknown provider.')
    return agent+':'+randomUUID()
  }
  async function read(id){
    if(session(id).agent==='codex')return orca.read(id)
    return {state:active.has(id)?'working':turns.get(id)?'done':'idle',entries:[],tool:null,reason:null}
  }
  async function talk(id,text,observe,timeout=120000,{history=true,store=true}={}){
    const {agent,model}=session(id)
    if(agent==='codex')return orca.talk(id,text,observe,timeout)
    if(active.has(id))throw Error('Wait for the previous reply.')
    const prior=history?turns.all(id).reverse():[]
    const turn=randomUUID()
    const report=state=>observe({state,entries:[],reason:null,tool:null})
    active.add(id)
    try{
      budget.sync(id)
      report('working')
      const result=await direct[agent](model,prior,text,timeout)
      if(result.error&&!result.tokens)throw Error(result.error)
      budget.charge(id,result.tokens,turn)
      if(result.error||!result.text?.trim())throw Error(result.error||'Empty provider reply.')
      if(store){
        const now=Date.now()
        db.prepare("INSERT INTO messages VALUES(?,?,?,'user',?,?),(?,?,?,'assistant',?,?)")
          .run(turn+'u',id,turn+'u',text,now,turn+'a',id,turn+'a',result.text,now)
      }
      report('done')
      return result.text
    }catch(e){report('error');throw e}
    finally{active.delete(id)}
  }
  return {launch,read,talk}
}
