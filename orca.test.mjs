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
