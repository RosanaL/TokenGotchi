import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,renameSync,writeFileSync,mkdtempSync,readlinkSync,readdirSync,rmdirSync} from 'node:fs'
import {basename,resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const release=process.argv.includes('--release')
const identity=process.env.TG_SIGN_IDENTITY
const profile=process.env.TG_NOTARY_PROFILE
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit'})
const output=(cmd,...args)=>execFileSync(cmd,args,{encoding:'utf8'}).trim()
const version=JSON.parse(readFileSync('package.json','utf8')).version
const architecture=process.arch==='arm64'?'arm64':'x86_64'
const dmgbuild=process.env.DMGBUILD||'dmgbuild'
const stem='TokenGotchi-'+version+'-macOS-'+architecture
const file=resolve('dist',stem+(release?'':'-preview')+'.dmg')
const pending=resolve('dist',stem+'-pending-'+process.pid+'.dmg')
if(process.platform!=='darwin')throw Error('Package on macOS.')
if(release){
  if(!identity?.startsWith('Developer ID Application: ')||!profile)
    throw Error('Public release requires TG_SIGN_IDENTITY and TG_NOTARY_PROFILE. No files were submitted.')
  const identities=output('/usr/bin/security','find-identity','-v','-p','codesigning')
  if(!identities.includes('"'+identity+'"'))throw Error('Developer ID Application identity unavailable.')
  if(existsSync(file))throw Error('Release already exists. Use a new version or archive the old release first.')
}
run(dmgbuild,'--version')
run(process.execPath,'desktop/build.mjs',...(release?['--release']:[]))
run('swift','-module-cache-path','dist/ModuleCache','desktop/Installer.swift')
run(dmgbuild,'-s','desktop/dmg-settings.py','TokenGotchi',pending)
const verifyImage=()=>{
  run('/usr/bin/hdiutil','verify',pending)
  const mount=mkdtempSync(join(tmpdir(),'tg-verify-'))
  run('/usr/bin/hdiutil','attach','-readonly','-nobrowse','-mountpoint',mount,pending)
  try{
    if(readlinkSync(join(mount,'Applications'))!=='/Applications'||!existsSync(join(mount,'.DS_Store')))throw Error('Missing installation layout.')
    const app=join(mount,'TokenGotchi.app')
    if(readdirSync(app,{recursive:true}).some(path=>/(^|\/)(\.tokengotchi|\.env|\.git|node_modules|.*\.sqlite|.*\.db)(\/|$)/.test(path)))
      throw Error('Private or development files found in the application.')
    for(const component of ['TokenGotchi','node']){
      const archs=output('/usr/bin/lipo','-archs',join(app,'Contents/MacOS',component)).split(' ')
      if(!archs.includes(architecture))throw Error('Unexpected architecture: '+component)
    }
    run('/usr/bin/codesign','--verify','--deep','--strict',app)
    if(release)run('/usr/sbin/spctl','--assess','--type','execute','--verbose=4',app)
  }finally{
    run('/usr/bin/hdiutil','detach',mount)
    if(existsSync(mount))rmdirSync(mount)
  }
}
if(release){
  run('/usr/bin/codesign','--sign',identity,'--timestamp',pending)
  run('/usr/bin/codesign','--verify','--strict',pending)
  const response=JSON.parse(output('xcrun','notarytool','submit',pending,'--keychain-profile',profile,'--wait','--output-format','json'))
  console.log('Notarization',response.id,response.status)
  if(response.status!=='Accepted')throw Error('Notarization incomplete. Inspect the notary log before releasing.')
  run('xcrun','stapler','staple',pending)
  run('xcrun','stapler','validate',pending)
  run('/usr/sbin/spctl','--assess','--type','open','--context','context:primary-signature','--verbose=4',pending)
}
verifyImage()
renameSync(pending,file)
const digest=createHash('sha256').update(readFileSync(file)).digest('hex')
writeFileSync(file+'.sha256',digest+'  '+basename(file)+'\n')
console.log(release?'Notarized release':'Local preview only. No Developer ID or notarization.',file)
