import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {mkdirSync,cpSync,copyFileSync,existsSync,renameSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

if(process.platform!=='darwin'||Number(process.versions.node.split('.')[0])!==24)
  throw Error('Build on macOS with Node.js 24.')
const source=fileURLToPath(new URL('../',import.meta.url))
process.chdir(source)
const production=process.argv.includes('--release')
const identity=production?process.env.TG_SIGN_IDENTITY:'-'
if(production&&!identity?.startsWith('Developer ID Application: '))throw Error('Set TG_SIGN_IDENTITY to a Developer ID Application identity.')
const timestamp=production?'--timestamp':'--timestamp=none'
const out=resolve('dist')
const app=join(out,'TokenGotchi.app')
const stage=join(out,'build-'+process.pid+'.app')
const contents=join(stage,'Contents')
const res=join(contents,'Resources')
const bin=join(contents,'MacOS')
const service=join(res,'service')
const icon=join(out,'Treehouse.iconset')
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit'})
for(const dir of [bin,join(service,'web'),icon,join(res,'Notices')])mkdirSync(dir,{recursive:true})
const cache=join(out,'ModuleCache')
const arch=process.arch==='arm64'?'arm64':'x86_64'
run('swiftc','-target',arch+'-apple-macosx13.5','-module-cache-path',cache,'-swift-version','5','-O','desktop/main.swift','-o',join(bin,'TokenGotchi'))
run('swift','-module-cache-path',cache,'desktop/Icon.swift',icon)
run('iconutil','-c','icns',icon,'-o',join(res,'Treehouse.icns'))
copyFileSync('desktop/Info.plist',join(contents,'Info.plist'))
copyFileSync(process.execPath,join(bin,'node'))
const nodeLicense=resolve(dirname(process.execPath),'../LICENSE')
if(!existsSync(nodeLicense))throw Error('Build with the official Node.js 24 distribution including its LICENSE.')
copyFileSync(nodeLicense,join(res,'Notices','Node.txt'))
for(const name of ['phaser','react','react-dom','scheduler']){
  const filename='node_modules/'+name+'/LICENSE'
  copyFileSync(existsSync(filename)?filename:filename+'.md',join(res,'Notices',name+'.txt'))
}
for(const name of ['budget','development','edits','models','orca','pet','profiles','providers','review','router','server','team','workflow'])
  copyFileSync(name+'.mjs',join(service,name+'.mjs'))
for(const name of ['schema.sql','web/index.html','web/style.css'])
  copyFileSync(name,join(service,name))
for(const name of ['room','sprites','pets/mochi-idle','pets/mochi-hungry','pets/mochi-work','pets/mochi-happy','pets/mochi-wait','pets/mochi-sleep','pets/mochi-eat','pets/momo','pets/pip'])
  cpSync('web/art/'+name+'.png',join(service,'web/art',name+'.png'))
await build({entryPoints:['web/app.jsx'],bundle:true,minify:true,outfile:join(service,'web/app.js'),define:{'process.env.NODE_ENV':'"production"'}})
const options=['--force','--options','runtime',timestamp,'--sign',identity]
run('codesign',...options,'--identifier','local.tokengotchi.desktop.node','--entitlements','desktop/node.entitlements',join(bin,'node'))
run('codesign',...options,stage)
run('codesign','--verify','--deep','--strict',stage)
if(existsSync(app))renameSync(app,join(out,'TokenGotchi-previous-'+Date.now()+'.app'))
renameSync(stage,app)
console.log('Ready: '+app)
