import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {readFileSync,writeFileSync,mkdtempSync,rmSync,symlinkSync} from 'node:fs'
import {router} from './router.mjs'
import {ledger} from './budget.mjs'
import {claudeResult,googleResult,connectGoogle,googleTurn} from './providers.mjs'
import {workflow} from './workflow.mjs'
import {editScope,reviewInput} from './edits.mjs'
import {checkModel} from './models.mjs'

function setup(t){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
 t.after(()=>db.close())
 for(const [slot,agent,model] of [['Mochi','codex','gpt'],['Pip','claude','sonnet'],['Momo','gemini','gemini-example']]){
   db.prepare('INSERT INTO pets(id,name,species,role,default_agent,created_at) VALUES(?,?,?,?,?,0)').run(slot,slot,'cat','dev',agent)
   db.prepare("INSERT INTO sessions(id,pet_id,worktree,agent,model,started_at) VALUES(?,?,'home',?,?,1)").run(slot,slot,agent,model)
 }
 return db
}
test('three providers exchange both drafts and reviews in parallel with separate meters',async t=>{
 const db=setup(t)
 const sent={}
 const mock=async(model,prior,text)=>{
   assert.equal(prior.length,0)
   const key=text.split('|')[0]
   sent[key]={model,text}
   await new Promise(resolve=>setTimeout(resolve,3))
   return {tokens:11,text:'reply-'+key}
 }
 const api=router(db,{talk:async(id,text)=>{
   assert.equal(id,'Mochi')
   if(text.startsWith('plan|'))return '{"Pip":"draft","Momo":"check"}'
   for(const k of ['pip','momo','PipCheck','MomoCheck'])assert.ok(text.includes('reply-'+k))
   return 'complete'
 }},{claude:mock,gemini:mock})
 let active=0,peak=0
 const result=await workflow('goal',()=>{},(k,actor,title,deps,text)=>api.talk(actor,k+'|'+text,s=>{
    active+=s.state==='working'?1:-1
    peak=Math.max(active,peak)
 },1000,{history:false}))
 assert.equal(result,'complete')
 assert.equal(peak,2)
 assert.equal(sent.pip.model,'sonnet')
 assert.equal(sent.momo.model,'gemini-example')
 assert.match(sent.PipCheck.text,/reply-momo/)
 assert.match(sent.MomoCheck.text,/reply-pip/)
 const b=ledger(db)
 for(const id of ['Pip','Momo']){
   assert.equal(b.view(id).used,22)
   assert.equal(b.sync(id),0)
   assert.equal(b.history(id,'home').totals.social,22)
 }
})
test('only direct chat sends prior turns from the same session, and unknown usage stops a reply',async t=>{
 const db=setup(t)
 const mock=async(model,prior,text)=>{
   if(!text.startsWith('first-'))assert.deepEqual(prior.map(e=>e.text),['first-'+model,'answer'])
   else assert.deepEqual(prior,[])
   return {tokens:text==='bad'?null:5,text:'answer'}
 }
 const api=router(db,null,{claude:mock,gemini:mock})
 for(const [name,text] of [['Pip','first-sonnet'],['Pip','second'],['Momo','first-gemini-example']])
   await api.talk(name,text,()=>{})
 await assert.rejects(api.talk('Momo','bad',()=>{}),/usage/)
 const budget=ledger(db)
 assert.equal(budget.view('Momo').used,5)
 assert.equal(budget.view('Pip').used,10)
 assert.equal(db.prepare('SELECT count(*) AS n FROM messages').get().n,6)
})
test('new chat approval binds both the company and its own catalog',async()=>{
 const old={model:'same',agent:'codex'}
 const next={previous:'same',previousAgent:'codex',agent:'claude',model:'same'}
 const catalog=async a=>a==='claude'?[{id:'sonnet'}]:[{id:'same'}]
 await assert.rejects(checkModel(old,next,catalog),/Confirm/)
 await assert.rejects(checkModel(old,{...next,newChat:true},catalog),/unavailable/)
 assert.equal(await checkModel(old,{...next,model:'sonnet',newChat:true},catalog),true)
})
test('Claude usage includes cache writes and reads, Gemini counts its total once',()=>{
 assert.equal(claudeResult({result:'ok',usage:{input_tokens:8,cache_creation_input_tokens:3,cache_read_input_tokens:9,output_tokens:2}}).tokens,22)
 const reply=googleResult({usageMetadata:{totalTokenCount:48},candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'skip'},{text:'answer'}]}}]})
 assert.deepEqual(reply,{tokens:48,text:'answer',error:null})
 assert.ok(googleResult({candidates:[{finishReason:'MAX_TOKENS'}]}).error)
})
test('Gemini validates the catalog and keeps keys out of URLs, errors, prompts and results',async t=>{
 const key='test-key-in-memory'
 const original=globalThis.fetch
 t.after(()=>globalThis.fetch=original)
 globalThis.fetch=async(url,opts)=>{
   assert.equal(opts.redirect,'error')
   assert.ok(!url.includes(key))
   assert.equal(opts.headers['x-goog-api-key'],key)
   if(opts.method==='GET')return Response.json({models:['gemini-example','gemini-image','other'].map(id=>({name:'models/'+id,supportedGenerationMethods:['generateContent']}))})
   assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-example:generateContent')
   assert.ok(!opts.body.includes(key))
   assert.equal(JSON.parse(opts.body).contents[1].role,'model')
   return Response.json({error:{message:key}},{status:403})
 }
 const items=await connectGoogle(key)
 assert.deepEqual(items.map(m=>m.id),['gemini-example'])
 await assert.rejects(googleTurn('gemini-example',[{role:'user',text:'hello'},{role:'assistant',text:'hi'}],'again',2000),/^Error: Google request failed \(403\)\. Check the API key and model access\.$/)
})
test('direct edits validate all replacements before writing, rejecting traversal and symlinks',t=>{
 const dir=mkdtempSync(join(tmpdir(),'tg-edits-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const git=(...args)=>execFileSync('git',args,{cwd:dir})
 git('init','-q')
 const path=join(dir,'example.txt')
 writeFileSync(path,'before')
 git('add','example.txt')
 const scope=editScope(dir,['example.txt','new.txt'])
 const edit={path:'example.txt',find:'before',replace:'after'}
 const apply=extra=>scope.apply(JSON.stringify({summary:'Changed',edits:[edit,extra]}))
 assert.throws(()=>apply({...edit,path:'../example.txt'}))
 assert.throws(()=>apply({...edit,path:'other.txt'}))
 assert.equal(readFileSync(path,'utf8'),'before')
 assert.equal(apply({path:'new.txt',find:'',replace:'new'}),'Changed')
 assert.equal(readFileSync(path,'utf8'),'after')
 symlinkSync(path,join(dir,'alias.txt'))
 assert.throws(()=>editScope(dir,['alias.txt']),/Unsafe/)
})


test('reviewer receives both complete committed diffs and the original scope',t=>{
 const dir=mkdtempSync(join(tmpdir(),'tg-review-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgSign=false',...args],{cwd:dir,encoding:'utf8'}).trim()
 git('init','-q')
 git('commit','-qm','base','--allow-empty')
 const base=git('rev-parse','HEAD')
 const commits=[]
 for(const name of ['a.txt','b.txt']){
   git('switch','-qc','edit-'+name,base)
   const scope=editScope(dir,[name])
   scope.apply(JSON.stringify({summary:'added',edits:[{path:name,find:'',replace:name+' content'}]}))
   git('add','--',name)
   git('commit','-qm','change')
   commits.push(git('rev-parse','HEAD'))
 }
 const scope={Pip:{paths:['a.txt']},Momo:{paths:['b.txt']}}
 const review=reviewInput(dir,base,...commits,'create files',scope)
 const data=JSON.parse(review.slice(review.indexOf('\n')+1))
 assert.match(data.Pip,/\+a\.txt content/)
 assert.match(data.Momo,/\+b\.txt content/)
 assert.deepEqual(data.scope,scope)
 assert.throws(()=>reviewInput(dir,base,base,commits[0],'incomplete',scope),/complete text diffs/)
})
