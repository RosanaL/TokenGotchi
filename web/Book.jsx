import React,{useEffect,useRef,useState} from 'react'
import {colors,shapes,validate} from '../profiles.mjs'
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
 useEffect(()=>{
   const book=dialog.current
   book.showModal()
   const abort=new AbortController()
   fetch('/api/models',{signal:abort.signal}).then(r=>r.json()).then(models=>{
     if(!Array.isArray(models))throw Error()
     setList(models)
     if(!pet.active&&models.length)change({model:(models.find(m=>m.preferred)||models[0]).id})
   }).catch(()=>{if(!abort.signal.aborted)setList([])})
   return ()=>{abort.abort();book.close()}
 },[])
 const {nickname,agentName,shape,color,model}=form
 const switching=pet.active&&model!==pet.model
 const save=async()=>{
   try {
     const profile=validate(pet.name,form,pets.filter(p=>p.name!==pet.name).map(p=>p.nickname))
     await act(pet.active?'customize':'hatch',{...profile,previous:pet.model,newChat:switching})
   } catch(e){warn(e.message)}
 }
 return <dialog ref={dialog} className="book" aria-busy={!!pending} aria-labelledby="book-title" onCancel={e=>{e.preventDefault();if(!pending)close()}}>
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
     <label>Company<select value={form.agent} onChange={e=>change({agent:e.target.value})}>
       <option value="codex">OpenAI</option>
       <option disabled>Anthropic · unavailable</option>
       <option disabled>Google · unavailable</option>
     </select></label>
     <label>Model<select value={model} disabled={!list?.length} onChange={e=>change({model:e.target.value})}>
       {!list?.some(m=>m.id===model)&&<option value={model}>{model||(list?'Unavailable':'Loading…')}</option>}
       {list?.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
     </select></label>
     <label>Nickname<input maxLength={12} value={nickname} placeholder="Tofu" onChange={e=>change({nickname:e.target.value})}/></label>
     <label>Agent name<input maxLength={22} value={agentName} placeholder="Tester or Code Reviewer" onChange={e=>change({agentName:e.target.value})}/></label>
     <small role="status" className={error?'error':''}>{error||(switching?'Switching starts a new chat. Past messages stay in history.':list?.length===0?'Orca models unavailable. Reopen to retry.':'')}</small>
     <button className="yellow" disabled={!!pending||!model} onClick={save}>{pending?'Saving…':switching?'Save & start new chat':pet.active?'Save changes':'Adopt '+nickname}</button>
   </div>
   <button className="close" aria-label="Close book" onClick={close} disabled={!!pending}>×</button>
 </dialog>
}
