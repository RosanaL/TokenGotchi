import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,validate,assignment,colors,shapes} from './profiles.mjs'
import {modelCatalog,checkModel} from './models.mjs'
import {poseFor,source,paint} from './web/pixels.js'
import {mkdtempSync,copyFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'

const tofu={...initial('Momo'),nickname:'Tofu',agentName:'Code Reviewer',agent:'codex',model:'one',color:'Mint'}

test('all fifteen combinations keep the same routing key',()=>{
 for(const shape of shapes)for(const color in colors){
   const p=validate('Momo',{...tofu,shape,color},['Coco'])
   assert.equal(p.color,color)
   assert.equal(p.shape,shape)
   assert.match(assignment({Momo:p},'Momo'),/\["Momo","Tofu","Code Reviewer"\]/)
 }
 for(const invalid of [{agent:'unlisted'},{nickname:'mochi'},{nickname:' RAN '},{nickname:'coCo'},
   {nickname:'name\nextra'},{agentName:''},{color:'__proto__'},{color:['Mint']},{shape:'Horse'}])
   assert.throws(()=>validate('Momo',{...tofu,...invalid},['Coco']))
})
test('catalog deduplicates probes and requires consent for a real model change',async()=>{
 let calls=0
 const lookup=modelCatalog(async()=>{calls++;return {agent:'codex',models:[{id:'two'}]}})
 const current={model:'one'},next={model:'two',previous:'one'}
 assert.equal(await checkModel(current,{...next,model:'one'},lookup),false)
 await assert.rejects(checkModel(current,next,lookup),/Confirm/)
 await assert.rejects(checkModel(current,{...next,previous:'other'},lookup),/changed/)
 assert.equal(calls,0)
 assert.equal(await checkModel(current,{...next,newChat:true},lookup),true)
 await assert.rejects(checkModel(null,{model:'nonexistent'},lookup),/unavailable/)
 assert.equal(calls,1)
})
test('sprite state and palette preserve outlines, highlights and transparent pixels',()=>{
 const pet={name:'Pip',hungry:true}
 assert.equal(source('Cat',poseFor(pet,{workers:[]})),'hungry')
 assert.equal(poseFor(pet,{workers:['Pip']}),'work')
 assert.equal(poseFor(pet,{workers:['Pip'],eating:'Pip'}),'eat')
 assert.equal(source('Bunny','work'),'Bunny')
 const data=new Uint8ClampedArray([255,179,203,255,20,40,30,255,255,179,203,0])
 paint({getContext:()=>({drawImage(){},getImageData:()=>({data}),putImageData(){}})},{width:3,height:1},'Bunny','Mint')
 assert.deepEqual([...data],[122,230,190,255,20,40,30,255,255,179,203,0])
})

// Use a private workspace, home and mock CLI. No real accounts or sessions.
test('adoption, customization, chat rotation and a failed launch keep the right budget and history',t=>{
 const dir=mkdtempSync(join(tmpdir(),'tg-profile-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 for(const f of ['schema.sql','providers.mjs','router.mjs','pet.mjs','orca.mjs','models.mjs','profiles.mjs','budget.mjs'])
   copyFileSync(new URL(f,import.meta.url),join(dir,f))
 const binary=join(dir,'mock.mjs')
 writeFileSync(binary,`#!/usr/bin/env node
 const [, ,cmd,verb,...args]=process.argv
 const id=args[0]?.split(':')[1]
 const model=args[args.indexOf('--model')+1]
 const result=verb==='models'?{agent:'codex',models:['one','two','bad'].map(id=>({id}))}
   :verb==='status'?{loggedIn:true,apiProvider:'firstParty'}
   :verb==='launch'?{outcome:{kind:'structured',sessionId:model}}
   :{orcaSessionId:id,kind:'chat',agent:'codex',entries:[]}
 console.log(JSON.stringify(cmd==='auth'?result:{ok:model!=='bad',result,error:{message:'launch failed'}}))`,{mode:0o700})
 writeFileSync(join(dir,'check.mjs'),`
 import {db,runPet,room,profiles} from './pet.mjs'
 import {DatabaseSync} from 'node:sqlite'
 import {mkdirSync} from 'node:fs'
 import {ledger} from './budget.mjs'
 import assert from 'node:assert/strict'
 const dir='Library/Application Support/Orca'
 mkdirSync(dir,{recursive:true})
 const map=new DatabaseSync(dir+'/agent-session-domain.db')
 map.exec(\x60CREATE TABLE agent_session_records(session_id,adopted_native_id,record_json);
   INSERT INTO agent_session_records VALUES('one',NULL,'{"provider":"codex"}'),('two',NULL,'{"provider":"codex"}')\x60)
 map.close()
 const p=${JSON.stringify(tofu)}
 await runPet('hatch','Momo',p)
 const id=db.prepare("SELECT id FROM pets WHERE name='Momo'").get().id
 db.prepare("INSERT INTO messages VALUES('msg','one','test','assistant','Welcome',1)").run()
 const b=ledger(db)
 b.grant(25000)
 b.feed(id,'onigiri')
 const update={...p,nickname:'Bean',previous:'one'}
 await runPet('customize','Momo',update)
 assert.equal(profiles.roster().Momo.nickname,'Bean')
 assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,1)
 await assert.rejects(runPet('customize','Momo',{...update,model:'bad',newChat:true}),/launch failed/)
 assert.equal(profiles.roster().Momo.model,'one')
 await runPet('customize','Momo',{...update,model:'two',newChat:true})
 const [pet]=room(['Momo'])
 assert.equal(pet.messages[0].archived,1)
 assert.equal(pet.messages[0].body,'Welcome')
 assert.equal(pet.remaining,25000)
 assert.equal(pet.model,'two')
 assert.equal(pet.nickname,'Bean')
 assert.equal(pet.color,'Mint')
 assert.equal(db.prepare('SELECT count(*) n FROM sessions WHERE ended_at IS NULL').get().n,1)
 await runPet('customize','Momo',{...update,previous:'two',previousAgent:'codex',model:'haiku',agent:'claude',newChat:true})
 const claude=room(['Momo'])[0]
 assert.equal(claude.agent,'claude')
 assert.equal(claude.remaining,25000)
 assert.equal(claude.messages[0].agent,'codex')
 assert.equal(claude.messages[0].archived,1)
 globalThis.fetch=async()=>Response.json({models:[{name:'models/gemini-example',supportedGenerationMethods:['generateContent']}]})
 const {connectGoogle}=await import('./providers.mjs')
 await connectGoogle('temporary-mock-key')
 await runPet('customize','Momo',{...update,previous:'haiku',previousAgent:'claude',model:'gemini-example',agent:'gemini',newChat:true})
 globalThis.fetch=async(url,options)=>{
   assert.equal(JSON.parse(options.body).contents.length,1)
   return Response.json({usageMetadata:{totalTokenCount:25},candidates:[{finishReason:'STOP',content:{parts:[{text:'Test reply'}]}}]})
 }
 assert.equal(await runPet('talk','Momo','Test request'),'Test reply')
 const google=room(['Momo'])[0]
 assert.equal(google.agent,'gemini')
 assert.equal(google.remaining,24975)
 assert.equal(google.messages.at(-1).agent,'gemini')
 assert.equal(google.messages.at(-2).body,'Test request')
 assert.equal(profiles.roster().Momo.agent,'gemini')
 db.close()`)
 execFileSync(process.execPath,['check.mjs'],{cwd:dir,env:{...process.env,HOME:dir,ORCA_BIN:binary,CLAUDE_BIN:binary},timeout:15000})
})
