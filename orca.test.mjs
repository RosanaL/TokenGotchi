import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createAdapter,snapshot} from './orca.mjs'

const user={kind:'message',role:'user',text:'hi'}
const reply={kind:'message',role:'assistant',text:'hello'}
const error={kind:'error',text:'model unavailable'}
test('finished process with model error is not a reply',()=>{
  const end=snapshot({entries:[user,reply,user,error]},{state:'done'})
  assert.equal(end.state,'error')
  assert.equal(end.reply,null)
  assert.equal(end.reason,error.text)
})
test('pending permission and empty session are distinct',()=>{
  assert.equal(snapshot({entries:[]}).state,'idle')
  assert.equal(snapshot({entries:[user],state:'working'},{state:'blocked'}).state,'blocked')
  assert.equal(snapshot({entries:[user]},{state:'done'}).state,'unknown')
})
test('wait for matching success receipt before returning a reply',async()=>{
  const receipt={requestId:'r',orcaSessionId:'s'}
  let polls=0
  const api=createAdapter(async(_,op,...args)=>{
    if(op==='send'){
      assert.deepEqual(args,['--id','orca_session_id:s','--text','hi'])
      return {status:'accepted',receipt}
    }
    if(op==='show') return {...receipt,places:[]}
    if(op==='read') return {...receipt,kind:'chat',agent:'codex',
      ...[ {entries:[]}, {entries:[user],state:'working'}, {entries:[user,reply],state:'done'} ][polls++]}
    if(op==='wait') return {...receipt,status:'done',outcome:'success'}
  })
  const states=[]
  assert.equal(await api.talk('s','hi',s=>states.push(s.state)),'hello')
  assert.deepEqual(states,['working','done'])
})
test('refuse non-chat fallback and mismatched history',async()=>{
  const api=createAdapter(async()=>({outcome:{kind:'terminal'},orcaSessionId:'other'}))
  await assert.rejects(api.launch('test','.'),/structured/)
  await assert.rejects(api.read('s'),/Unexpected/)
})

test('desktop coordination ignores other terminals and never sends shell input',async()=>{
  const {coordinator}=await import('./orca.mjs')
  const ws='/example/Tree House'
  const title='TokenGotchi Coordinator'
  const existing={worktreePath:ws,title,connected:true,handle:'owned'}
  const entries=[{...existing,worktreePath:'/other'},{...existing,title:'My terminal'},{...existing,orphaned:true}]
  const calls=[]
  const rpc=async(...args)=>{
    calls.push(args)
    if(args[1]==='list')return {terminals:entries}
    if(args[1]==='create')return {terminal:{handle:'new'}}
    throw Error('Unexpected command')
  }
  assert.equal(await coordinator(rpc,ws),'new')
  assert.deepEqual(calls[1],['terminal','create','--worktree','path:'+ws,'--title',title])
  entries.push(existing)
  assert.equal(await coordinator(rpc,ws),'owned')
  assert.equal(calls.length,3)
})

test('desktop coordinator refuses to guess a caller after an unconfirmed create',async()=>{
  const {coordinator}=await import('./orca.mjs')
  await assert.rejects(coordinator(async()=>({terminals:[]}),'/example'),/coordinator/)
})

test('personal mode registers one work folder without exposing the data directory',async()=>{
  const {registerPersonal}=await import('./orca.mjs')
  const path='/example/Treehouse'
  const repos=[]
  const calls=[]
  const rpc=async(...args)=>{
    if(args[1]==='list')return {repos}
    calls.push(args)
    repos.push({path:args[3]})
  }
  await registerPersonal(rpc,path)
  await registerPersonal(rpc,path)
  assert.deepEqual(calls,[['repo','add','--path',path,'--kind','folder']])
})
