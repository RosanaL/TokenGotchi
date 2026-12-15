import test from 'node:test'
import assert from 'node:assert/strict'
import {checkFiles,validateBrief,verdict} from './review.mjs'
import {readFileSync} from 'node:fs'

test('the Phase 6 work order has separate edit scopes',()=>{
 validateBrief(JSON.parse(readFileSync(new URL('./phase6.json',import.meta.url))))
 const brief=(p,m)=>({goal:'build',Pip:{paths:[p]},Momo:{paths:[m]}})
 for(const path of ['web/','web/art.js','web','web/sub/','../secret','/etc','a/../secret','.git/','node_modules/','*','-a',''])
   assert.throws(()=>validateBrief(brief('web/',path)))
 assert.throws(()=>validateBrief({}))
 validateBrief(brief('web/','web.test.mjs'))
})
test('reject empty work and edits outside the assigned paths, including staged changes',()=>{
 const check=files=>checkFiles('Pip',['web/','app.js'],files)
 check(['web/art/a.png','app.js'])
 for(const files of [[],['web2/app.jsx'],['app.js.tmp'],['web/a.js','server.mjs']])assert.throws(()=>check(files))
})
test('only explicit boolean approval with written review authorizes a merge',()=>{
 for(const answer of ['Looks good','{}','{"approve":"true","review":"yes"}','{"approve":false,"review":"stop"}','{"approve":true,"review":" "}'])
   assert.throws(()=>verdict(answer))
 assert.equal(verdict('{"approve":true,"review":"Verified both diffs."}'),'Verified both diffs.')
})
test('all shipped source, interface and guide files use English',async()=>{
 const {readdirSync}=await import('node:fs')
 const root=new URL('.',import.meta.url)
 function scan(dir){
   for(const item of readdirSync(dir,{withFileTypes:true})){
     if(item.name.startsWith('.')||item.name==='node_modules')continue
     const next=new URL(item.name+(item.isDirectory()?'/':''),dir)
     if(item.isDirectory())scan(next)
     else if(/\.(?:jsx?|mjs|md|html|css|json|svg|sql)$/i.test(item.name))
       assert.doesNotMatch(readFileSync(next,'utf8'),/\p{Script=Han}/u,next.pathname)
   }
 }
 scan(root)
})
