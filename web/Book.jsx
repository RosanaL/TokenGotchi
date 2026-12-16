import React,{useEffect,useRef,useState} from 'react'
import {colors,shapes,validate,companies} from '../profiles.mjs'
import {paint,source,pathFor} from './pixels'

export function Portrait({pet:{shape,color}}){
 const ref=useRef()
 useEffect(()=>{
   const image=new Image()
   image.onload=()=>paint(ref.current,image,shape,color)
   image.src=pathFor(source(shape))
   return ()=>{image.onload=null}
 },[shape,color])
 return <canvas ref={ref} className="pixel" role="img" aria-label={color+' '+shape}/>
}
export function Book({pet,pets,close,act,pending}){
 const dialog=useRef()
 const [list,setList]=useState(null)
 const [form,set]=useState(()=>({
   shape:pet.shape,color:pet.color,model:pet.model||'',agent:pet.agent,
   nickname:pet.active?pet.nickname:'',agentName:pet.active?pet.agentName:''
 }))
 const [error,warn]=useState('')
 const change=patch=>{if(pending)return;set(old=>({...old,...patch}));warn('')}
 const [connecting,busy]=useState(false)
 const [issue,problem]=useState('')
 const [refresh,reload]=useState(0)
 const secret=useRef()
 const {nickname,agentName,shape,color,model,agent}=form
 const switching=pet.active&&(agent!==pet.agent||model!==pet.model)
 useEffect(()=>{
   const book=dialog.current
   book.showModal()
   return ()=>book.close()
 },[])
 function populate(models){
   if(!Array.isArray(models)||!models.length)throw Error(models.error||(agent==='codex'?'Install Orca and sign in, or switch companies.':'No models found. Check the provider and retry.'))
   setList(models)
   const original=agent===pet.agent&&pet.model
   change({model:original||(models.find(m=>m.preferred)||models[0]).id})
   problem('')
 }
 useEffect(()=>{
   const abort=new AbortController()
   setList(null);problem('')
   fetch('/api/models/'+agent,{signal:abort.signal}).then(r=>r.json()).then(models=>{
     if(!abort.signal.aborted)populate(models)
   }).catch(e=>{if(!abort.signal.aborted){setList([]);problem(e.message)}})
   return ()=>abort.abort()
 },[agent,refresh])
 async function connect(){
   const value=secret.current.value
   secret.current.value=''
   busy(true);warn('')
   try{
     const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'connectGoogle',value})})
     populate(await r.json())
   }catch(e){warn(e.message)}
   finally{busy(false)}
 }
 const save=async()=>{
   try {
     const profile=validate(pet.name,form,pets.filter(p=>p.name!==pet.name).map(p=>p.nickname))
     await act(pet.active?'customize':'hatch',{...profile,previous:pet.model,previousAgent:pet.agent,newChat:switching})
   } catch(e){warn(e.message)}
 }
 return <dialog ref={dialog} className="book" aria-busy={!!pending} aria-labelledby="book-title" onCancel={e=>{e.preventDefault();if(!pending&&!connecting)close()}}>
   <div className="page look">
     <strong>{nickname.trim()||'Your pet'}</strong>
     <div>{agentName.trim()||color+' '+shape.toLowerCase()}</div>
     <div className="portrait" style={{background:colors[color][2]}}><Portrait key={shape+color} pet={form}/></div>
     Shape
     <div className="shapes">{shapes.map(s=><button key={s} aria-label={s} aria-pressed={s===shape} onClick={()=>change({shape:s})}>
       <Portrait pet={{shape:s,color}}/>{s}</button>)}</div>
     <div>Color <span>{color}</span></div>
     <div className="swatches">{Object.entries(colors).map(([c,[hex]])=>
       <button key={c} title={c} aria-label={c} aria-pressed={c===color} style={{background:hex}} onClick={()=>change({color:c})}>{c===color?'✓':''}</button>)}</div>
   </div>
   <div className="rings">{Array.from({length:7},(_,i)=><i key={i}/>)}</div>
   <div className="page fields">
     <strong id="book-title">{pet.active?'Customize pet':'Adopt a pet'}</strong>
     <label>Company<select value={agent} disabled={connecting||!!pending} onChange={e=>{setList(null);problem('');change({agent:e.target.value,model:e.target.value===pet.agent?pet.model||'':''})}}>
       {Object.entries(companies).map(([id,name])=><option key={id} value={id}>{name}</option>)}
     </select></label>
     {issue&&agent==='gemini'?<div className="connection">
       <b>Connect Gemini</b>
       <p>Use a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio key</a>. All Google pets share this key until the server stops.</p>
       <label>Gemini API key<input ref={secret} type="password" autoComplete="off" placeholder="Paste key here" onKeyDown={e=>{if(e.key==='Enter'&&!connecting)connect()}}/></label>
       <small className="error" role="status">{error||(issue.startsWith('Connect Google')?'':issue)}</small>
       <button className="yellow" disabled={connecting} onClick={connect}>{connecting?'Checking…':'Connect Google'}</button>
       <button className="link" disabled={connecting} onClick={()=>reload(refresh+1)}>Check again</button>
     </div>:<>
     <label>Model<select value={model} disabled={!list?.length} onChange={e=>change({model:e.target.value})}>
       {!list?.some(m=>m.id===model)&&<option value={model}>{model||(list?'Unavailable':'Loading…')}</option>}
       {list?.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
     </select></label>
     <label>Nickname<input maxLength={12} value={nickname} placeholder="Tofu" onChange={e=>change({nickname:e.target.value})}/></label>
     <label>Agent name<input maxLength={22} value={agentName} placeholder="Tester or Code Reviewer" onChange={e=>change({agentName:e.target.value})}/></label>
     <small role="status" className={error?'error':''}>{error||issue||(switching?'A new chat starts with '+companies[agent]+'. Previous chats stay local.':agent==='claude'?'Claude Code · model access depends on your plan.':agent==='gemini'?'Google · connected for this server session.':'')}</small>
     <button className="yellow" disabled={!!pending||!model||!!issue&&switching} onClick={save}>{pending?'Saving…':switching?'Save & start new chat':pet.active?'Save changes':'Adopt '+nickname}</button></>}
   </div>
   <button className="close" aria-label="Close book" onClick={close} disabled={!!pending||connecting}>×</button>
 </dialog>
}
