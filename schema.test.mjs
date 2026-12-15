import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test, beforeEach, afterEach} from 'node:test'

let db
const sql = readFileSync(new URL('./schema.sql', import.meta.url),'utf8')
const value = query => Object.values(db.prepare(query).get())[0]
beforeEach(() => {
  db = new DatabaseSync(':memory:')
  db.exec(sql)
  db.exec(`
    INSERT INTO workspace VALUES(1,'local','folder:sample','Home');
    INSERT INTO pets(id,name,species,role,default_agent,created_at) VALUES
      ('m','Mochi','cat','builder','codex',1),('p','Pip','seal','tester','claude',1);
    INSERT INTO sessions(id,pet_id,orca_session_id,worktree,agent,started_at) VALUES
      ('s','m','one','home','codex',1),('t','p','two','qa','claude',2);
    INSERT INTO runs VALUES('r',NULL,'s','Ship CSV export',3),('other',NULL,NULL,'Docs',4);
    INSERT INTO tasks(run_id,id,spec) VALUES ('r','a','Build'),('r','b','Test'),
      ('r','c','Review'),('other','x','Write');
    INSERT INTO dependencies VALUES('r','b','a'),('r','c','b');
  `)
})
afterEach(() => {
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0)
  db.close()
})
test('v1 - session rotation keeps the pet and separate chat history',()=>{
  assert.equal(value('PRAGMA user_version'),1)
  db.exec(`INSERT INTO messages VALUES('1','s','msg','user','Build CSV',1);
    UPDATE sessions SET ended_at=5 WHERE id='s';
    INSERT INTO sessions VALUES('new','m','three','home','claude',NULL,NULL,6,NULL);`)
  assert.equal(value("SELECT count(*) FROM sessions WHERE pet_id='m'"),2)
  assert.throws(()=>db.exec("UPDATE sessions SET pet_id='p' WHERE id='s'"),/fixed/)
  assert.throws(()=>db.exec("INSERT INTO messages VALUES('2','s','msg','user','Build CSV',1)"),/UNIQUE/)
})
test('DAG - only ready tasks, no cycles or cross-run edges',()=>{
  const ready=()=>value("SELECT id FROM ready_tasks WHERE run_id='r'")
  assert.equal(ready(),'a')
  assert.throws(()=>db.exec("INSERT INTO dependencies VALUES('r','a','c')"),/cycle/)
  assert.throws(()=>db.exec("INSERT INTO dependencies VALUES('r','a','x')"),/FOREIGN/)
  db.exec("UPDATE tasks SET state='done' WHERE id='a'")
  assert.equal(ready(),'b')
  assert.throws(()=>db.exec("INSERT INTO attempts VALUES('1','r','b','t',NULL,1,NULL,3,4)"),/CHECK/)
})
test('feed - no overdraft, replay or double charge',()=>{
  const feed="INSERT INTO budget_events VALUES('f','feed','m',NULL,'onigiri',2000,2)"
  assert.throws(()=>db.exec(feed),/insufficient/)
  db.exec("INSERT INTO budget_events VALUES('g','grant',NULL,NULL,NULL,5000,1)")
  db.exec(feed)
  assert.throws(()=>db.exec(feed),/duplicate/)
  assert.throws(()=>db.exec('DELETE FROM budget_events'),/immutable/)
  assert.equal(value('SELECT available FROM pantry'),3000)
  assert.equal(value("SELECT remaining FROM pet_balances WHERE pet_id='m'"),2000)
})
test('usage - record overrun, preserve shared account limits',()=>{
  db.exec(`INSERT INTO rate_windows VALUES('codex','acct','main',300,90,NULL,1);
    INSERT INTO budget_events VALUES ('g','grant',NULL,NULL,NULL,1000,1),
    ('f','feed','m',NULL,'berry',1000,2),('u','usage',NULL,'s',NULL,1050,3)`)
  assert.equal(value("SELECT remaining FROM pet_balances WHERE pet_id='m'"),-50)
  assert.equal(value("SELECT remaining FROM pet_balances WHERE pet_id='p'"),0)
  assert.equal(value('SELECT used_percent FROM rate_windows'),90)
})
test('status - ignore stale progress',()=>{
  db.exec(`INSERT INTO session_status(session_id,state,observed_at) VALUES('s','done',20);
    UPDATE session_status SET state='working',observed_at=10 WHERE session_id='s'`)
  assert.equal(value('SELECT state FROM session_status'),'done')
})
