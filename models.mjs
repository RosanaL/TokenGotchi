import {orca} from './orca.mjs'

// Only expose agents with a working usage meter and structured Orca chat.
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
export async function checkModel(current,input,lookup=models){
  if(current){
    if(input.previous!==current.model)throw Error('Model changed. Reopen this card.')
    if(current.model===input.model)return false
    if(input.newChat!==true)throw Error('Confirm a new chat to switch models.')
  }
  if(!(await lookup()).some(m=>m.id===input.model))throw Error('Model unavailable. Reopen this card to refresh the list.')
  return true
}
