import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'

const run = promisify(execFile)
const mac = '/Applications/Orca.app/Contents/Resources/bin/orca'
const binary = process.env.ORCA_BIN || (existsSync(mac) ? mac : 'orca')

async function rpc(...args) {
  let output
  try {
    output = (await run(binary, [...args,'--environment','local','--json'],
      {timeout:45000, maxBuffer:16*1024*1024})).stdout
  } catch (e) {
    // agent wait returns exit 2 while a turn is in progress.
    if (!e.stdout) throw Error(e.stderr?.trim() || 'Orca unavailable: '+(e.code || e.signal))
    output = e.stdout
  }
  const envelope = JSON.parse(output)
  if (!envelope.ok) throw Error(envelope.error?.message || 'Orca RPC failed')
  return envelope.result
}

export const desktopWorkspace=process.env.TG_DESKTOP_WORKSPACE
export const personalData=desktopWorkspace&&process.env.TG_PERSONAL_DATA
export const canCoordinate=!!(process.env.ORCA_TERMINAL_HANDLE||(desktopWorkspace&&existsSync(binary)))
let readyUntil=0,starting,handle
export async function ensureOrca(){
  if(!desktopWorkspace||Date.now()<readyUntil)return
  if(!starting)starting=(async()=>{
    if(!existsSync(binary))throw Error('Install Orca in Applications for Codex, Team and Dev.')
    const ready=async()=>{try{return (await rpc('status')).runtime?.reachable}catch{return false}}
    if(!await ready()){
      await run('/usr/bin/open',['-gj','-a','Orca'],{timeout:10000})
      const until=Date.now()+30000
      while(!await ready()){
        if(Date.now()>until)throw Error('Orca is still starting. Check your workspace and try again.')
        await sleep(500)
      }
    }
    readyUntil=Date.now()+5000
  })().finally(()=>{starting=null})
  return starting
}

// Only a dedicated coordinator may own a new Run. Never send it a shell command.
export async function coordinator(call,workspace){
  const title='TokenGotchi Coordinator'
  const selector='path:'+workspace
  const list=async()=> (await call('terminal','list','--worktree',selector)).terminals.find(t=>
    t.worktreePath===workspace&&t.title===title&&!t.orphaned&&t.connected&&t.handle)
  const current=await list()
  if(current)return current.handle
  const created=await call('terminal','create','--worktree',selector,'--title',title)
  const id=created.terminal?.handle||created.terminalHandle||created.handle||(await list())?.handle
  if(!id)throw Error('Orca did not return a coordinator. Check the workspace in Orca.')
  return id
}
// Register only the empty work folder, never the sibling private data directory.
export async function registerPersonal(call,folder){
  const {repos}=await call('repo','list')
  if(!repos.some(r=>r.path===folder))await call('repo','add','--path',folder,'--kind','folder')
}
let registering
export async function orca(...args){
  await ensureOrca()
  if(personalData&&((args[0]==='agent'&&args[1]==='launch')||(args[0]==='orchestration'&&args[1]==='run-create'))){
    registering??=registerPersonal(rpc,desktopWorkspace).finally(()=>{registering=null})
    await registering
  }
  if(desktopWorkspace&&args[0]==='orchestration'){
    if(!handle||args[1]==='run-create')handle=await coordinator(rpc,desktopWorkspace)
    args.push('--from',handle)
  }
  return rpc(...args)
}

export function snapshot(history, place) {
  const entries = history.entries
  const lastUser = entries.findLastIndex(e=>e.role==='user')
  const turn = entries.slice(Math.max(lastUser,0))
  const last = turn.findLast(e=>e.kind==='error' || (e.role==='assistant' && e.text))
  const reason = last?.kind==='error' ? last.text || 'Codex failed' : null
  const live = place?.state
  let state = 'unknown'
  if (['blocked','waiting'].includes(live)) state=live
  else if (history.state==='working' || live==='working') state='working'
  else if (reason) state='error'
  else if (history.state==='done' && last?.role==='assistant') state='done'
  else if (!entries.length) state='idle'
  return {state, reason, reply:state==='done' ? last.text : null, tool:place?.toolName ?? null, entries}
}

export function createAdapter(call=orca) {
  const handle = id=>'orca_session_id:'+id
  async function read(id) {
    const [history,show] = await Promise.all([
      call('agent','read',handle(id),'--limit','100'),
      call('agent','show',handle(id))
    ])
    if (history.orcaSessionId!==id || show.orcaSessionId!==id ||
        history.kind!=='chat' || history.agent!=='codex') throw Error('Unexpected Orca session')
    return snapshot(history,show.places?.find(p=>p.orcaSessionId===id))
  }
  async function launch(model,dir) {
    const {outcome}=await call('agent','launch','--agent','codex','--surface','chat',
      '--worktree','path:'+dir,'--model',model,...(desktopWorkspace?[]:['--focus']))
    if (outcome.kind!=='structured' || !outcome.sessionId) throw Error('Expected structured Orca chat')
    return outcome.sessionId
  }
  async function talk(id,text,observe,timeout=120000) {
    const before=await read(id)
    if (['working','waiting','blocked'].includes(before.state)) throw Error('Resolve active turn in Orca first')
    const sent=await call('agent','send','--id',handle(id),'--text',text)
    const request=sent.receipt?.requestId
    if (sent.status!=='accepted' || !request || sent.receipt.orcaSessionId!==id) throw Error('Send not acknowledged')
    const deadline=Date.now()+timeout
    let result
    do {
      const current=await read(id)
      const user=current.entries.findLast(e=>e.role==='user')
      const matches=user?.text?.trim()===text.trim()
      if (['blocked','waiting'].includes(current.state)) {
        observe(current)
        throw Error('Open Orca to handle the pending request: '+request)
      }
      if (!result && current.state==='working') observe(current)
      if (!result) {
        const ack=await call('agent','wait',request,'--timeout','1')
        if (ack.requestId!==request || ack.orcaSessionId!==id) throw Error('Unexpected receipt')
        if (ack.status==='timed_out') continue
        if (ack.status!=='done' || ack.outcome!=='success') {
          const end=await read(id)
          observe({...end,state:'error',reason:end.reason || ack.outcome || ack.status,reply:null})
          throw Error(end.reason || 'Orca turn: '+(ack.outcome || ack.status))
        }
        result=ack
        continue
      }
      if (matches && current.state==='done') {
        observe(current)
        return current.reply
      }
      await sleep(300)
    } while (Date.now()<deadline)
    throw Error('Reply not confirmed. Check Orca before resending. Request '+request)
  }
  return {launch,read,talk}
}
