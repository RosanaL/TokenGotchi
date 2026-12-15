import test from 'node:test'
import assert from 'node:assert/strict'
import {workflow,overlap,parsePlan} from './workflow.mjs'
import {ledger} from './budget.mjs'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'

test('two live branches exchange drafts before the captain synthesizes',async()=>{
 const phases=[],complete=new Set(),prompts={}
 let count=0,peak=0
 const result=await workflow('goal',p=>phases.push(p),async(k,who,title,deps,prompt)=>{
   for(const dep of deps)assert.ok(complete.has(dep))
   prompts[k]=prompt
   peak=Math.max(++count,peak)
   await new Promise(resolve=>setImmediate(resolve))
   count--
   complete.add(k)
   return k==='plan'?'{"Pip":"compute","Momo":"review"}':'out-'+k
 })
 assert.equal(result,'out-final')
 assert.equal(peak,2)
 assert.equal(complete.size,6)
 assert.match(prompts.pip,/compute/)
 assert.match(prompts.momo,/review/)
 assert.match(prompts.PipCheck,/out-momo/)
 assert.match(prompts.MomoCheck,/out-pip/)
 for(const k of ['pip','momo','PipCheck','MomoCheck'])assert.ok(prompts.final.includes('out-'+k))
 assert.deepEqual(phases,['planning','parallel','review','summary'])
})
test('no summary on a missing result, joins the sibling',async()=>{
 const calls=[]
 await assert.rejects(workflow('x',()=>{},async k=>{
   if(k==='plan')return '{"Pip":"a","Momo":"b"}'
   if(k==='pip')throw Error('offline')
   await new Promise(resolve=>setImmediate(resolve))
   calls.push(k)
 }),/offline/)
 assert.deepEqual(calls,['momo'])
 assert.throws(()=>parsePlan('{"Pip":"a"}'))
 assert.throws(()=>parsePlan('{"Pip":"a","Momo":"a"}'))
})
test('parallel time counts observed intervals only',()=>{
 assert.equal(overlap([{working:2,responded:5},{working:3,responded:10}]),2)
 assert.equal(overlap([{working:2,responded:5},{working:7,responded:10}]),0)
 assert.equal(overlap([{working:1},{working:2}]),null)
})
test('verify team recommendations against actual ledger thresholds and overflow',()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
 db.exec("INSERT INTO pets(id,name,species,role,default_agent,created_at) VALUES('m','Mochi','cat','dev','codex',0); INSERT INTO sessions(id,pet_id,worktree,agent,started_at) VALUES('s','m','home','codex',0)")
 const b=ledger(db)
 b.sync('s',()=>({thread:'t',total:0}))
 b.grant(90000);b.feed('m','bento')
 const spend=total=>b.sync('s',()=>({thread:'t',total}))
 spend(4999)
 assert.throws(()=>b.feed('m','berry'),/capacity/)
 assert.equal(b.pantry(),40000)
 spend(5000);b.feed('m','berry')
 assert.equal(b.view('m').remaining,50000)
 spend(39000);b.check('m')
 spend(39001);assert.throws(()=>b.check('m'))
 spend(39148);b.grant(5000);b.feed('m','berry')
 assert.equal(b.view('m').remaining,20852)
 assert.equal(b.pantry(),35000)
 db.close()
})
