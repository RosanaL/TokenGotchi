import {claudeModels,googleModels} from './providers.mjs'
import {orca} from './orca.mjs'

// Orca supplies the local Codex catalog.
export function modelCatalog(call=orca){
  let request,expires=0
  return async()=>{
    if(!request||Date.now()>expires){
      expires=Date.now()+60000
      request=call('agent','models','--agent','codex').then(result=>{
        if(result.agent!=='codex'||!result.models?.length)throw Error('No Codex models available.')
        return result.models.filter(m=>typeof m.id==='string'&&m.id).map(m=>({id:m.id,label:m.label||m.id,preferred:!!m.isDefault}))
      }).catch(()=>{expires=0;return []})
    }
    return request
  }
}
export const models=modelCatalog()
export async function catalog(agent){
  if(agent==='codex')return models()
  if(agent==='claude')return claudeModels()
  if(agent==='gemini')return googleModels()
  throw Error('Unknown company.')
}
export async function readyForRun(roster){
  await Promise.all([...new Set(Object.values(roster).map(p=>p.agent))].filter(a=>a!=='codex').map(async agent=>{
    const list=await catalog(agent)
    for(const p of Object.values(roster))if(p.agent===agent&&!list.some(m=>m.id===p.model))
      throw Error('Update the model for '+p.nickname+' in Customize.')
  }))
}
export async function checkModel(current,input,lookup=catalog){
  if(current){
    if((input.previousAgent||'codex')!==(current.agent||'codex')||input.previous!==current.model)throw Error('Model changed. Reopen this card.')
    if(current.model===input.model&&(current.agent||'codex')===(input.agent||'codex'))return false
    if(input.newChat!==true)throw Error('Confirm a new chat to switch models.')
  }
  if(!(await lookup(input.agent)).some(m=>m.id===input.model))throw Error('Model unavailable. Reopen this card to refresh the list.')
  return true
}
