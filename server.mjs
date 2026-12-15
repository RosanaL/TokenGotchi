import {createServer} from 'node:http'
import {readFileSync, readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {runPet,room} from './pet.mjs'
import {startTeam,currentTeam,prepareTeam} from './team.mjs'
import {foods} from './budget.mjs'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const host='127.0.0.1:4317'
const origin='http://'+host
const js=(await build({entryPoints:['web/app.jsx'],bundle:true,write:false,minify:true,
  define:{'process.env.NODE_ENV':'"production"'}})).outputFiles[0].contents
const files=new Map([['/','text/html'],['/style.css','text/css'],['/app.js','application/javascript']])
for(const file of readdirSync('web/art')) if(/^[\w-]+\.png$/.test(file)) files.set('/art/'+file,'image/png')
const busy=new Map()
const lastErrors=new Map()
const names=['Mochi','Pip','Momo']
const view=()=>({team:currentTeam(),orchestrator:!!process.env.ORCA_TERMINAL_HANDLE,pets:room(names),busy:Object.fromEntries(busy),errors:Object.fromEntries(lastErrors),foods:Object.fromEntries(foods)})
const response=(res,data,status=200)=>{
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify(data))
}
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  const url=req.url
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin) ||
    req.headers['sec-fetch-site']==='cross-site') return response(res,{},403)
  try {
    if(req.method==='GET' && files.has(url)){
      const contents=url==='/app.js'?js:readFileSync(url==='/'?'web/index.html':'web'+url)
      res.writeHead(200,{'Content-Type':files.get(url)+'; charset=utf-8'})
      return res.end(contents)
    }
    if(req.method==='GET' && url==='/api/room')return response(res,view())
    if(req.method!=='POST'||url!=='/api/action'||req.headers.origin!==origin||
       req.headers['content-type']!=='application/json')return response(res,{},403)
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){raw+=chunk;if(raw.length>8192)throw Error('消息过长')}
    const {action,name,value,key}=JSON.parse(raw)
    if(action==='team'||action==='prepare'){
      if(!/^[a-f0-9-]{36}$/.test(key)||busy.size||currentTeam()?.finished===null)throw Error('小队正在忙，请稍候')
      if(action==='prepare')prepareTeam(key)
      else startTeam(value,key).catch(e=>console.error('Team:',e.message))
      return response(res,view(),202)
    }
    if(currentTeam()?.finished===null)throw Error('小队正在协作，请稍候')
    if(!names.includes(name)||!['talk','hatch','feed','grant','status','renew'].includes(action))throw Error('无效操作')
    if(busy.has(name))throw Error('请等当前操作完成')
    if(action==='talk' && (typeof value!=='string'||!value.trim()||value.length>1800))throw Error('请输入 1–1800 个字符')
    if(action==='feed' && !foods.has(value))throw Error('无效食物')
    if(['grant','feed'].includes(action) && !/^[a-f0-9-]{36}$/.test(key))throw Error('缺少操作编号')
    const params=action==='grant'?['50000',key]:action==='feed'?[name,value,key]:action==='talk'?[name,value.trim()]:[name]
    busy.set(name,action)
    lastErrors.delete(name)
    try {
      await runPet(action,...params)
    } catch(e){
      if(action==='talk'||action==='status') lastErrors.set(name,e.message)
      throw e
    } finally {busy.delete(name)}
    response(res,view())
  } catch(e){response(res,{error:e.message},400)}
}).listen(4317,'127.0.0.1',()=>console.log('TokenGotchi · '+origin))
