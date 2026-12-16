import {routeKey} from './profiles.mjs'
import {profiles} from './pet.mjs'
import {connectGoogle} from './providers.mjs'
import {readyForRun,catalog} from './models.mjs'
import {models} from './models.mjs'
import {development,startDevelopment} from './development.mjs'
import {createServer} from 'node:http'
import {readFileSync, readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {desktopWorkspace,canCoordinate,ensureOrca,personalData} from './orca.mjs'
import {runPet,room,tokenHistory} from './pet.mjs'
import {startTeam,currentTeam,prepareTeam} from './team.mjs'
import {foods} from './budget.mjs'

// Provider configuration has already been read. Keep Google keys out of subprocesses.
delete process.env.GEMINI_API_KEY
delete process.env.GOOGLE_API_KEY
const assets=fileURLToPath(new URL('.',import.meta.url))
process.chdir(desktopWorkspace||assets)
delete process.env.TG_DESKTOP_WORKSPACE
delete process.env.TG_PERSONAL_DATA
const host='127.0.0.1:4317'
const origin='http://'+host
const js=desktopWorkspace?readFileSync(join(assets,'web/app.js')):(await (await import('esbuild')).build({entryPoints:['web/app.jsx'],bundle:true,write:false,minify:true,
  define:{'process.env.NODE_ENV':'"production"'}})).outputFiles[0].contents
const files=new Map([['/','text/html'],['/style.css','text/css'],['/app.js','application/javascript']])
for(const file of readdirSync(join(assets,'web/art'))) if(/^[\w-]+\.png$/.test(file)) files.set('/art/'+file,'image/png')
for(const file of readdirSync(join(assets,'web/art/pets'))) if(/^[\w-]+\.png$/.test(file)) files.set('/art/pets/'+file,'image/png')
const busy=new Map()
const lastErrors=new Map()
const names=['Mochi','Pip','Momo']
const view=()=>({personal:!!personalData,dev:personalData?null:development(),team:currentTeam(),desktop:!!desktopWorkspace,orchestrator:canCoordinate,pets:room(names),busy:Object.fromEntries(busy),errors:Object.fromEntries(lastErrors),foods:Object.fromEntries(foods)})
const response=(res,data,status=200)=>{
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify(data))
}
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  const url=req.url
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin) ||
    req.headers['sec-fetch-site']==='cross-site') return response(res,{},403)
  try {
    if(req.method==='GET' && files.has(url)){
      const contents=url==='/app.js'?js:readFileSync(join(assets,url==='/'?'web/index.html':'web'+url))
      res.writeHead(200,{'Content-Type':files.get(url)+'; charset=utf-8'})
      return res.end(contents)
    }
    if(req.method==='GET' && url.startsWith('/api/tokens/') && names.includes(url.slice(12)))return response(res,tokenHistory(url.slice(12)))
    if(req.method==='GET' && url.startsWith('/api/models/'))return response(res,await catalog(url.slice(12)))
    if(req.method==='GET' && url==='/api/models')return response(res,await models())
    if(req.method==='GET' && url==='/api/room')return response(res,view())
    if(req.method!=='POST'||url!=='/api/action'||req.headers.origin!==origin||
       req.headers['content-type']!=='application/json')return response(res,{},403)
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){raw+=chunk;if(raw.length>8192)throw Error('Message too long')}
    const {action,name,value,key,route}=JSON.parse(raw)
    if(action==='develop'&&personalData)throw Error('Choose a development checkout in View and reopen the app first.')
    if(!personalData&&development()?.active)throw Error('Development in progress. Check Dev for updates.')
    if(['talk','team','develop'].includes(action)&&route!==routeKey(room(names)))throw Error('Team changed. Refresh before sending.')
    if(action==='connectGoogle'){
      if(busy.size||currentTeam()?.finished===null)throw Error('Wait for current actions to finish.')
      busy.set('google',action)
      try{return response(res,await connectGoogle(value))}
      finally{busy.delete('google')}
    }
    if(busy.has('google'))throw Error('Connecting Google.')
    if(action==='team'||action==='develop'){
      if(busy.size||currentTeam()?.finished===null)throw Error('Wait for current actions to finish.')
      busy.set('preflight',action)
      try{await readyForRun(profiles.roster());await ensureOrca()}
      finally{busy.delete('preflight')}
    }
    if(busy.has('preflight'))throw Error('Checking the team.')
    if(action==='develop'){
      if(busy.size||typeof key!=='string')throw Error('Wait for current actions to finish.')
      startDevelopment(value,key).catch(e=>console.error('Development:',e.message))
      return response(res,view(),202)
    }
    if(action==='team'||action==='prepare'){
      if(!/^[a-f0-9-]{36}$/.test(key)||busy.size||currentTeam()?.finished===null)throw Error('Team busy. Please wait.')
      if(action==='prepare')prepareTeam(key)
      else startTeam(value,key).catch(e=>console.error('Team:',e.message))
      return response(res,view(),202)
    }
    if(currentTeam()?.finished===null)throw Error('Team run in progress. Please wait.')
    if(!names.includes(name)||!['talk','hatch','customize','feed','grant','status','renew'].includes(action))throw Error('Invalid action')
    if(busy.has(name))throw Error('Wait for the current action to finish.')
    if(action==='talk' && (typeof value!=='string'||!value.trim()||value.length>1800))throw Error('Enter 1–1,800 characters.')
    if(action==='feed' && !foods.has(value))throw Error('Unknown food')
    if(['grant','feed'].includes(action) && !/^[a-f0-9-]{36}$/.test(key))throw Error('Missing action ID')
    const profile=['hatch','customize'].includes(action)
    if(profile&&(!value||typeof value!=='object'||Array.isArray(value)))throw Error('Complete the pet card first.')
    if((profile&&busy.size)||[...busy.values()].some(a=>['hatch','customize'].includes(a)))throw Error('Please wait for the current action.')
    const params=profile?[name,value]:action==='grant'?['50000',key]:action==='feed'?[name,value,key]:action==='talk'?[name,value.trim()]:[name]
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
})
server.on('error',e=>{
  if(desktopWorkspace)console.log(e.code==='EADDRINUSE'?'TG_PORT_BUSY':'TG_FAILED')
  else console.error(e.message)
  process.exitCode=1
  process.stdin.pause()
})
server.listen(4317,'127.0.0.1',()=>{
  console.log(desktopWorkspace?'TG_READY':'TokenGotchi · '+origin)
  if(!desktopWorkspace)return
  const stop=()=>{
    if(busy.size||currentTeam()?.finished===null||(!personalData&&development()?.active)){
      console.log('TG_BUSY')
      return false
    }
    process.stdin.pause()
    server.close(()=>process.exit(0))
    return true
  }
  process.stdin.setEncoding('utf8')
  process.stdin.on('data',cmd=>{if(cmd.trim()==='quit')stop()})
  process.stdin.on('end',()=>{if(!stop())setInterval(stop,2000).unref()})
})
