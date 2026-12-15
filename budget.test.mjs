import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {test,beforeEach,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {ledger} from './budget.mjs'

let db,b
const count=(total,thread='a')=>b.sync('s',()=>({thread,total}))
beforeEach(()=>{
  db=new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
  db.exec(`INSERT INTO pets(id,name,species,role,default_agent,created_at) VALUES('m','Mochi','cat','dev','codex',0);
    INSERT INTO sessions(id,pet_id,worktree,agent,started_at) VALUES('s','m','home','codex',0)`)
  b=ledger(db)
})
afterEach(()=>db.close())

test('Mochi: existing usage baseline, hungry, feed, spend, hungry, refill',()=>{
  count(29376)
  assert.equal(b.view('m').hunger,100)
  assert.throws(()=>b.check('m'),/not sent/)
  b.grant(50000)
  b.feed('m','onigiri')
  b.check('m')
  assert.equal(b.view('m').hunger,50)
  assert.equal(count(44239),14863)
  assert.equal(count(44239),0)
  assert.deepEqual(b.view('m'),{remaining:10137,hunger:80,available:25000,used:14863,hungry:true,pending:0})
  assert.throws(()=>b.check('m'))
  b.feed('m','onigiri')
  b.check('m')
  assert.equal(b.view('m').remaining,35137)
})
test('unavailable counters, rollover and replacement do not corrupt balances',()=>{
  count(0,null)
  count(500)
  assert.throws(()=>count(101))
  assert.throws(()=>count(900,'b'))
  assert.throws(()=>count(null))
  assert.equal(b.view('m').remaining,-500)
  assert.equal(b.view('m').hunger,100)
})
test('duplicate, invalid, oversized or unfunded meals never spend twice',()=>{
  assert.throws(()=>b.grant(-1))
  b.grant(55000,'start')
  assert.throws(()=>b.grant(55000,'start'))
  b.feed('m','berry','one')
  assert.throws(()=>b.feed('m','berry','one'))
  assert.throws(()=>b.feed('m','bento'))
  assert.throws(()=>b.feed('m','other'))
  assert.equal(b.pantry(),50000)
})
test('delayed usage blocks next send, parallel status refresh clears it',()=>{
  count(0)
  b.grant(50000)
  b.feed('m','bento')
  b.pending('s',0)
  count(0)
  assert.throws(()=>b.check('m'),/sync/)
  count(100)
  b.pending('s',0)
  b.check('m')
})

test('token history separates home and worktree sessions and excludes other pets',()=>{
  b.grant(50000)
  b.feed('m','onigiri')
  count(0)
  count(500)
  db.exec("INSERT INTO sessions(id,pet_id,worktree,agent,model,started_at,ended_at) VALUES('d','m','other','codex','example',1,2)")
  b.sync('d',()=>({thread:'dev',total:10}))
  b.sync('d',()=>({thread:'dev',total:880}))
  const {events,totals}=b.history('m','home')
  assert.equal(events[0].model,'example')
  assert.deepEqual(events.map(e=>e.groupName),['dev','social','fed'])
  assert.deepEqual(totals,{fed:25000,social:500,dev:870})
  assert.equal(totals.fed-totals.social-totals.dev,b.view('m').remaining)
  assert.deepEqual(b.history('other','home').events,[])
})
