import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'

test('public packaging stops before signing or submission without credentials',()=>{
 const env={...process.env}
 delete env.TG_SIGN_IDENTITY
 delete env.TG_NOTARY_PROFILE
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('desktop/package.mjs',import.meta.url)),'--release'],{env,encoding:'utf8'})
 assert.notEqual(result.status,0)
 assert.match(result.stderr,process.platform==='darwin'?/No files were submitted/:/Package on macOS/)
})

test('app and installer agree on the version and minimum OS',()=>{
 const plist=readFileSync(new URL('desktop/Info.plist',import.meta.url),'utf8')
 const version=JSON.parse(readFileSync(new URL('package.json',import.meta.url),'utf8')).version
 assert.ok(plist.includes('<key>CFBundleShortVersionString</key><string>'+version+'</string>'))
 assert.ok(plist.includes('<key>LSMinimumSystemVersion</key><string>13.5</string>'))
})
