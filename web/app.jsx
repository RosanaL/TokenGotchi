import {companies,routeKey} from '../profiles.mjs'
import {Book,Portrait} from './Book'
import React,{useState as state,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {frames,positions,custom,foodNames} from './art'
import {startGame} from './game'
const fmt=n=>n?.toLocaleString('en-US')
function Art({id}){
 const [x,y,w,h]=frames[id]
 return <i style={{aspectRatio:w+'/'+h,backgroundImage:'url('+(custom[id]||'/art/sprites.png')+')',
   backgroundSize:custom[id]?'contain':125400/w+'% auto',backgroundPosition:custom[id]?'center':100*x/(1254-w)+'% '+100*y/(1254-h)+'%'}}/>
}
function Logo(){
 return <svg className="logo" viewBox="0 0 460 114" aria-label="TokenGotchi">
  <defs><linearGradient id="ice" x2="0" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#44dcff"/></linearGradient></defs>
  {[['white',27,85],['#081974',17,85],['#005edc',11,79],['url(#ice)',1,77]].map(([color,size,y])=>
    <text key={size} x="18" y={y} textLength="386" lengthAdjust="spacingAndGlyphs" fill={color} stroke={color} strokeLinejoin="round" strokeWidth={size}>TokenGotchi</text>)}
  <text x="392" y="64" fill="#ffda12" stroke="#063893" strokeWidth="5" fontSize="68">★</text>
 </svg>
}
const phases={planning:'Assigning tasks',parallel:'Working in parallel',review:'Peer review',summary:'Writing the summary',done:'Complete',failed:'Incomplete'}
const label=(run,slot)=>run.roster?.[slot]?.nickname||slot
const provider=p=>companies[p?.agent||'codex']
function Recipients({pets,dev}){
 return <div className="recipients">
   {pets.map(p=><div key={p.name}><b>{p.nickname}</b> {provider(p)} · {p.model||'Choose a model'}</div>)}
   <small>{dev?'Workers receive the goal and assigned files. The captain receives both diffs.':'These providers receive the goal, assignments and peer feedback across six turns.'} Provider limits and charges apply.</small>
 </div>
}
function Step({s,run}){
 let output=s.output||''
 if(s.step==='plan'&&output){
   try{
     const plan=JSON.parse(output.replace(/^```(?:json)?\s*|\s*```$/gi,''))
     output=label(run,'Pip')+' · '+plan.Pip+'\n'+label(run,'Momo')+' · '+plan.Momo
   }catch{}
 }
 const elapsed=s.responded&&s.working?((s.responded-s.working)/1000).toFixed(1)+'s':''
 return <details className="step">
   <summary>{label(run,s.actor)} · {s.title}<small>{({done:'✓ '+elapsed,running:'Running',pending:'Pending',failed:'Failed'})[s.state]}</small></summary>
   {s.issue&&<p>{s.issue}</p>}
   <p>{output.replaceAll('**','')}</p>
   {run.roster?.[s.actor]&&<div>{provider(run.roster[s.actor])} · {run.roster[s.actor].model}</div>}
   <small>{s.native} {s.usage!=null?' · '+fmt(s.usage)+' tokens':''}</small>
 </details>
}
function Board({data,act,compose,write,goal,changeGoal,pending,pick}){
 const r=data.team
 const active=r?.finished===null
 const cost=data.pets.reduce((sum,p)=>sum+Math.max(0,Math.ceil((40000-(p.remaining??0))/5000)*5000),0)
 const ready=data.pets.every(p=>p.active&&!p.pending&&p.remaining>=35000)
 const missing=data.pets.find(p=>!p.active)
 const final=r?.steps.find(x=>x.step==='final')
 const drafting=!active&&(compose||!r)
 return <>
 <section className="roster">{data.pets.map((p,i)=><button key={p.name} disabled={active} onClick={()=>pick(p.name)}>
   <Portrait pet={p}/><b>{p.nickname}</b>
   <small>{active?r.steps.find(s=>s.actor===p.name&&s.state==='running')?.title||'Waiting':!p.active?'Adopt me':p.pending?'Sync pending':fmt(p.remaining)}</small>
 </button>)}</section>
 {drafting?<section className="mission">
  <b>Give {data.pets[0].nickname} a team goal</b>
  <textarea value={goal} onChange={e=>changeGoal(e.target.value)} placeholder="Try: Design a treehouse tour for new players. Compare two approaches and flag any risks." maxLength={800} aria-label="Team goal"/>
  <Recipients pets={data.pets}/><small>Each pet needs at least 35k tokens.</small>
  {!data.orchestrator?<p>{data.desktop?'Install Orca in Applications for Team.':'Run npm start in the Orca terminal.'}</p>:missing?<button className="yellow" onClick={()=>pick(missing.name)}>Adopt {missing.name}</button>:
    !ready?<button disabled={!!pending} className="yellow" onClick={()=>act('prepare')}>Top up team budget · {fmt(cost)}</button>:
    <button className="yellow" disabled={!!pending||!goal.trim()} onClick={()=>act('team',goal.trim())}>Start team run</button>}
  {!ready&&!missing&&<small>Your backpack will top up each pet’s balance to at least 40k tokens. We’ll add {fmt(Math.max(0,cost-data.pets[0].available))} local tokens to cover the shortfall.</small>}
  {r&&<button className="link" onClick={()=>write(false)}>View previous results</button>}
 </section>:<>
   <div className="sub">{phases[r.phase]} <small>{r.steps.filter(s=>s.state==='done').length}/6 {r.overlap>0?'· In parallel for '+(r.overlap/1000).toFixed(1)+'s':''}</small></div>
   <section className="results" key={r.id}>
   {r.issue&&<p className="error">{r.issue}</p>}
   {final?.state==='done'&&<><b>★ {label(r,'Mochi')}’s summary</b><p>{final.output.replaceAll('**','')}</p></>}
   <b>Team goal</b><p>{r.objective}</p>
   {r.steps.map(s=><Step key={s.step} s={s} run={r}/>)}
   <small>{r.native} · {fmt(r.steps.reduce((n,s)=>n+(s.usage||0),0))} tokens</small>
   </section>
   {!active&&<button className="yellow" onClick={()=>write(true)}>+ New team goal</button>}
 </>}
 </>
}

function Revision({value}){
 if(!value)return '—'
 return <code title={value}>{String(value).replace(/\b[0-9a-f]{8,64}\b/gi,hash=>hash.slice(0,7))}</code>
}
function runTime(value){
 if(value==null)return '—'
 const date=new Date(value)
 return isNaN(date)?value:date.toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})
}
function DevBoard({data,act,pending}){
 if(data.personal)return <section>
   <h3>Connect a development checkout</h3>
   <p>Your personal treehouse supports chat and team discussions. Dev needs a TokenGotchi Git checkout and three registered worktrees in Orca.</p>
   <p>Use View → Choose Development Checkout… in the Mac menu, then quit and reopen the app. Each workspace keeps its own pets.</p>
 </section>
 const [compose,write]=state(!data.dev)
 const [goal,setGoal]=state('')
 const [paths,setPaths]=state({Pip:'',Momo:''})
 const scope=who=>({paths:paths[who].split(',').map(p=>p.trim()).filter(Boolean)})
 const ready=data.pets.every(p=>p.active&&!p.pending&&p.remaining>=35000)
 const cost=data.pets.reduce((sum,p)=>sum+Math.max(0,Math.ceil((40000-(p.remaining??0))/5000)*5000),0)
 const submit=async()=>{
   if(await act('develop',{goal:goal.trim(),Pip:scope('Pip'),Momo:scope('Momo')})){
     write(false);setGoal('');setPaths({Pip:'',Momo:''})
   }
 }
 if(!compose||data.dev?.active)return <>
   <DevRun run={data.dev}/>
   {!data.dev?.active&&<button className="yellow" onClick={()=>write(true)}>+ New dev task</button>}
 </>
 return <section className="mission">
   <label>What should {data.pets[0].nickname} build?
     <textarea value={goal} onChange={e=>setGoal(e.target.value)} maxLength={800} placeholder="Add a snack counter and test the totals."/>
   </label>
   <small>Separate files with commas. End folders with /.</small>
   {['Pip','Momo'].map(who=><label key={who}>{data.pets.find(p=>p.name===who).nickname} can edit
     <input placeholder={who==='Pip'?'web/':'budget.test.mjs'} value={paths[who]} onChange={e=>setPaths({...paths,[who]:e.target.value})} maxLength={500}/>
   </label>)}
   <Recipients pets={data.pets} dev/><small>Workers edit separate Git worktrees. {data.pets[0].nickname} reviews and merges locally into tokengotchi/mochi. Tests run on the merged code.</small>
   {!data.orchestrator?<p>{data.desktop?'Install Orca in Applications for Dev.':'Start the server in Orca.'}</p>:data.pets.some(p=>!p.active||p.pending)?<p>Adopt and sync all three pets first.</p>:
     ready?<button className="yellow" disabled={!!pending||!goal.trim()||!scope('Pip').paths.length||!scope('Momo').paths.length} onClick={submit}>Start coding</button>:
     <button className="yellow" disabled={!!pending} onClick={()=>act('prepare')}>Top up team budget · {fmt(cost)}</button>}
   {!ready&&<small>Local budget only. No purchase.</small>}
   {data.dev&&<button className="link" onClick={()=>write(false)}>Back to results</button>}
 </section>
}
function devTitle(s){
 return s.key==='Plan'?'Plan':s.key==='Review'?'Review & merge':'Code'
}
function devSummary(s,run){
 if(s.key==='Plan'&&s.summary){
   try{const plan=JSON.parse(s.summary);return label(run,'Pip')+' · '+plan.Pip+'\n'+label(run,'Momo')+' · '+plan.Momo}catch{}
 }
 return s.summary?.replaceAll('**','')
}
function DevRun({run}){
 if(!run)return <section>No Orca development run yet.</section>
 const steps=run.steps||[]
 return <section className="results" key={run.runId}>
   <div className="phase">{run.phase} <small>{steps.filter(s=>s.state==='done').length}/4 done</small></div>
   <p>{run.goal}</p>
   {run.overlap>0&&<small>Parallel for {(run.overlap/1000).toFixed(1)}s {run.passed&&' · '+run.passed+' tests passed'}</small>}
   <dl>
     <dt>Run ID</dt><dd><code>{run.runId}</code></dd>
     <dt>Merge</dt><dd><Revision value={run.merge}/></dd>
   </dl>
   {run.error&&<p className="error" role="alert">{run.error}</p>}
   {steps.map((s,i)=><details className="step" key={s.actor+i}>
     <summary>{label(run,s.actor)} · {devTitle(s)} <small>{s.state==='done'?'✓':s.state} {s.commit&&<Revision value={s.commit}/>}</small></summary>
     <dl>
       {run.roster?.[s.actor]&&<><dt>Model</dt><dd>{provider(run.roster[s.actor])} · {run.roster[s.actor].model}</dd></>}
       <dt>Branch</dt><dd>{s.branch||'—'}</dd>
       <dt>Started</dt><dd>{runTime(s.started)}</dd>
       <dt>Ended</dt><dd>{runTime(s.ended)}</dd>
       <dt>Tokens</dt><dd>{fmt(s.usage)??'—'}</dd>
     </dl>
     <p>{devSummary(s,run)}</p>
     {s.files?.length>0&&<small>{s.files.join(', ')}</small>}
   </details>)}
 </section>
}

function TokenLog({pet,act,pending,open}){
 const [data,show]=state()
 useEffect(()=>{
   const controller=new AbortController()
   fetch('/api/tokens/'+pet.name,{signal:controller.signal})
    .then(r=>r.json()).then(show).catch(()=>{if(!controller.signal.aborted)show({error:'Unable to load token history.'})})
   return ()=>controller.abort()
 },[pet.name,pet.used,pet.remaining])
 return <>
  <section className="journal">
    <b>{pet.nickname} · {fmt(pet.remaining)} in bowl</b>
    {!data?<p>Loading…</p>:data.error?<p>{data.error}</p>:<>
      <div className="totals">
       <span>Fed<b>+{fmt(data.totals.fed)}</b></span>
       <span>Chat + Team<b>−{fmt(data.totals.social)}</b></span>
       <span>Dev<b>−{fmt(data.totals.dev)}</b></span>
      </div>
      <small>{pet.pending?'Usage sync pending. ':''}Last 30 entries · local tokens</small>
      <div className="entries">
      {!data.events.length&&<p>No snacks or usage yet.</p>}
      {data.events.map(e=><div key={e.seq}>
        <span>{e.food?(foodNames[e.food]||'Team refill'):e.groupName==='dev'?'Dev':'Chat + Team'}
          <small>{runTime(e.time)}{e.model&&<><br/>{provider(e)} · {e.model}</>}</small></span>
        <b className={e.food?'credit':'debit'}>{e.food?'+':'−'}{fmt(e.tokens)}</b>
      </div>)}
      </div>
    </>}
  </section>
  <div className="foot"><button onClick={()=>open('pet')}>Back to pet</button><button disabled={!!pending} onClick={()=>act('status')}>↻ Sync</button></div>
 </>
}

function NightLights(){
 const points=Array.from({length:23},(_,i)=>{
   const x=i/22
   return [x*1585,Math.round(62+78*Math.abs(Math.sin(x*2*Math.PI)))]
 })
 return <div className="glow" aria-hidden="true">
   <svg viewBox="0 0 1585 992"><polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" stroke="#172047" strokeWidth="3"/></svg>
   {points.map(([x,y],i)=><i key={i} style={{left:x/15.85+'%',top:y/9.92+'%',animationDelay:-i*.37+'s'}}/>)}
 </div>
}
function App(){
 const [data,set]=state(),[name,select]=state('Mochi'),[book,showBook]=state(false),[happy,cheer]=state(''),[panel,open]=state('pet'),[draft,edit]=state({}),
 [toast,notify]=state(''),[eating,eat]=state(''),[pending,wait]=state(''),[drag,dragging]=state(''),[offline,disconnect]=state(false)
 const [goal,changeGoal]=state(''),[compose,write]=state(false)
 const [night,darken]=state(()=>localStorage.getItem('treehouse-light')==='night')
 const game=useRef(),events=useRef({workers:[]}),timer=useRef(),bottom=useRef(),version=useRef(0)
 const update=async(body)=>{
   const v=++version.current
   const r=await fetch(body?'/api/action':'/api/room',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
   const next=await r.json()
   if(!r.ok)throw Error(next.error||'Couldn’t load the treehouse.')
   if(v===version.current||body)set(next)
   disconnect(false)
   return next
 }
 useEffect(()=>{
   const phaser=startGame(game.current,events)
   const reload=()=>update().catch(()=>disconnect(true))
   reload()
   const t=setInterval(()=>{if(!document.hidden)reload()},1300)
   return ()=>{clearInterval(t);phaser.destroy(true)}
 },[])
 const pet=data?.pets.find(p=>p.name===name)
 useEffect(()=>{if(panel==='history')bottom.current?.scrollIntoView({block:'nearest'})},[panel,pet?.messages?.length])
 function say(msg){
   clearTimeout(timer.current);notify(msg);timer.current=setTimeout(()=>notify(''),3800)
 }
 const team=data?.team
 const teamed=team?.finished===null||data?.dev?.active
 const taskFor=k=>{
   const s=data?.dev?.steps.find(x=>x.actor===k&&x.state==='working')
   if(s&&data.dev.active)return {title:devTitle(s)}
   return teamed&&team?.steps.find(s=>s.actor===k&&s.state==='running')
 }
 const workers=data?Object.keys(positions).filter(k=>taskFor(k)||data.busy[k]==='talk'||data.pets.find(p=>p.name===k)?.state==='working'):[]
 if(pending==='talk'&&!workers.includes(name))workers.push(name)
 const offset=!panel?0:['team','dev'].includes(panel)?168:88
 events.current={eating,workers,pets:data?.pets,happy,night,offset}
 const working=workers.includes(name)
 const pick=(n,p='pet')=>{if(!pending){select(n);open(p)}else say('Please wait for the current action to finish.')}
 async function act(action,value){
   if(pending)return
   wait(action)
   try{
     const next=await update({name,action,value,route:routeKey(data.pets),key:crypto.randomUUID()})
     const p=next.pets.find(x=>x.name===name)
     if(action==='develop')return true
     if(action==='team'){write(false);changeGoal('');open('team')}
     if(action==='prepare')say('Local tokens allocated. No purchase was made.')
     if(action==='feed'){eat(name);setTimeout(()=>eat(''),1800);say(p.nickname+' ate a '+foodNames[value].toLowerCase()+'  +'+fmt(data.foods[value])+' tokens'); open('pet')}
     if(action==='grant'){say('Added 50,000 tokens to your backpack.');open('pet')}
     if(action==='talk'){cheer(name);setTimeout(()=>cheer(''),2800);edit(d=>({...d,[name]:''}));open('history')}
     if(action==='renew'){say('New chat started. You can still read past messages.');open('pet')}
     if(action==='hatch'||action==='customize'){
       showBook(false);open('pet');cheer(name);setTimeout(()=>cheer(''),2400)
       say(action==='hatch'?'Welcome home, '+p.nickname+'!':value.newChat?'New chat started for '+p.nickname+'.':p.nickname+' saved!')
     }
     if(action==='status')say(p.reason||'Synced with Orca')
   }catch(e){if(action==='hatch'||action==='customize')throw e;if(action==='talk')open('history');say(e.message==='insufficient pantry'?'Top up your backpack first.':e.message)}
   finally{wait('');dragging('')}
 }
 function feed(k){
   dragging('')
   if(!data.foods[k]||!pet.active)return
   if(pet.remaining+data.foods[k]>pet.capacity)return say('That won’t fit in the bowl. Try a smaller snack!')
   if(data.foods[k]>pet.available){open('bag');return}
   act('feed',k)
 }
 const toggle=p=>open(panel===p?'':p)
 const drop={onDragOver:e=>e.preventDefault(),onDrop:e=>{e.preventDefault();if(drag)feed(drag)}}
 const message=pet?.messages?.findLast(m=>!m.archived&&m.author==='assistant')?.body
 const fault=data?.errors[name]||pet?.reason
 const status=!pet?.active?'Adopt me':working?'Working':fault?'Needs attention':pet.pending?'Syncing':pet.hungry?'Hungry':pet.state==='waiting'||pet.state==='blocked'?'Waiting for you':'Ready'
 return <div className={night?'stage night':'stage'}>
  <div ref={game} id="game"/>
  {night&&<NightLights/>}
  <Logo/>
  {!pet?<div className="toast">{offline?'Can’t connect. Check the local server.':'Heading home…'}</div>:<>
  {book&&<Book {...{pet,pets:data.pets,act,pending}} close={()=>showBook(false)}/>}
  <header>
    <button className="toy light" aria-label={night?'Day mode':'Night mode'} title={night?'Day mode':'Night mode'} onClick={()=>{localStorage.setItem('treehouse-light',night?'day':'night');darken(!night)}}>{night?'☀':'☾'}</button>
    <button className="toy launch" title="Orca development run" aria-expanded={panel==='dev'} onClick={()=>toggle('dev')}>{data.dev?.active?'Coding…':'Dev'}</button>
    <button className="toy launch" onClick={()=>{write(!team);toggle('team')}}>{team?.finished===null?'Team at work…':'Team'}</button>
    <button className="toy" title="Chat history" aria-label="Chat history" onClick={()=>toggle('history')}>✉</button>
    <button className="toy balance" onClick={()=>toggle('bag')} title="Top up local tokens" aria-label={fmt(pet.available)+' local tokens available. Top up'}><b>★</b>{fmt(pet.available)} <em>+</em></button></header>
  <span id="ran" className="tag">Ran</span>
  {data.pets.map(p=>{
    const [x,y,w]=positions[p.name]
    const chosen=p.name===name
    return <button key={p.name} aria-label={'View '+p.nickname} className={'actor '+(p.name==='Mochi'?'captain ':p.name==='Momo'?'door ':'')+(chosen?'selected ':'')+(chosen&&drag?'target':'')}
      style={{left:(p.name==='Momo'?x-offset:x)/15.85+'%',top:y/9.92+'%',width:w/15.85+'%',height:(p.shape==='Bunny'?1.25:p.shape==='Cat'?1.12:1)*w/9.92+'%'}}
      onClick={()=>pick(p.name)} {...chosen?drop:{}}>
      <span className="tag">{p.nickname}{p.active?<small>{p.agentName}</small>:' +'}</span>
      {taskFor(p.name)?<span className="bubble">{taskFor(p.name).title}…</span>:chosen&&!teamed&&<span className="bubble">{eating===name?'Yum!':!p.active?'Take me home!':working?'Working…':fault?'Open chat to see what went wrong.':panel==='dev'&&data.dev?.phase==='merged'?(name==='Mochi'?'Both changes merged!':'My code is in!'):p.hungry?'Craving a rice ball…':message?message.replaceAll('**','').slice(0,24).replace(/[ —-]+$/,'')+(message.length>24?'…':''):'Hi, Ran!'}</span>}
    </button>
  })}
  <button className={'bowl '+(drag?'target':'')} title="Feed your pet" aria-label="Feed your pet" onClick={()=>open('pet')} {...drop}>♥</button>
  {panel&&<aside className={'toy card '+panel}>
    <h2>{({dev:'Orca dev run',team:'Treehouse team',pet:pet.nickname,tokens:'Token history',bag:'My backpack',history:'Chat with '+pet.nickname,friends:'Treehouse pals',quick:'Quick messages',renew:'New chat'})[panel]}</h2>
    <button className="close" title="Close" aria-label="Close" onClick={()=>open('')}>×</button>
    {panel==='tokens'&&<TokenLog key={pet.name} {...{pet,act,pending,open}}/>}
    {panel==='dev'&&<DevBoard {...{data,act,pending}}/>}
    {panel==='team'&&<Board {...{data,act,compose,write,goal,changeGoal,pending,pick}}/>}
    {panel==='pet'&&<>
     <section className="profile"><div className="avatar"><Portrait pet={pet}/></div>
       <div className="info"><strong>{pet.agentName}</strong>
       <div className="model">{provider(pet)}{pet.active?' · '+pet.model:''} · {status}</div>
       {pet.active?<><div>Hunger <b>{pet.hunger}%</b></div>
       <div className="meter"><div style={{width:pet.hunger+'%'}}/></div>
       <div>Bowl <b>{fmt(pet.remaining)} / 50k</b></div>
       <div className="meter green"><div style={{width:Math.max(0,pet.remaining/500)+'%'}}/></div></>:<p>Choose a company and model to start a new chat.</p>}</div>
     </section>
     {pet.active?<><div className="sub">Snacks <small>Click a snack or drag it to {pet.nickname}</small></div>
     <section className="foods">{Object.entries(data.foods).map(([k,n])=>
       <button draggable key={k} title={foodNames[k]+' +'+fmt(n)} onDragStart={e=>{dragging(k);e.dataTransfer.setData('text/plain',k)}} onDragEnd={()=>dragging('')} onClick={()=>feed(k)}>
         <Art id={k}/>{foodNames[k]}<br/>+{n/1000}k</button>)}</section>
     <div className="foot"><button title="Token history" onClick={()=>open('tokens')}>{fmt(pet.used)} used ›</button><button disabled={!!pending||!!teamed} onClick={()=>showBook(true)}>Customize</button><button onClick={()=>act('status')}>↻ Sync</button></div></>:
     <button className="yellow" disabled={!!pending} onClick={()=>showBook(true)}>Adopt {pet.nickname}</button>}
    </>}
    {panel==='renew'&&<section><p>Start a new {provider(pet)} chat with {pet.nickname}? You’ll keep your pet, budget and past messages. The new chat starts with no previous context.</p><button className="yellow" disabled={!!pending} onClick={()=>act('renew')}>Start new chat</button></section>}
    {panel==='bag'&&<section><h3>{fmt(pet.available)} tokens available</h3>
      <p>Strawberry +5k · Rice ball +25k · Bento +50k</p><p>The bowl holds 50k tokens. Feed your pet before chatting if it has less than 16k left. Topping up only adds local tokens. It won’t buy or reset model credits.</p>
      <button disabled={!!pending} className="yellow" onClick={()=>act('grant')}>Add 50,000 tokens</button>
      <button className="link" onClick={()=>open('pet')}>Back to pet card</button></section>}
    {panel==='friends'&&<section>{data.pets.map(p=><button className="friend" key={p.name} onClick={()=>pick(p.name)}><Portrait pet={p}/><span>{p.nickname}<small>{p.agentName}</small></span><small>{p.active?fmt(p.remaining)+' tokens':'Adopt me'}</small></button>)}</section>}
    {panel==='quick'&&<section>{['What are we doing today?','Can you summarize our progress?','What do you need from me next?','Great work! Take a break.'].map(s=><button className="friend" key={s} onClick={()=>{edit({...draft,[name]:s});open('pet')}}>{s}</button>)}</section>}
    {panel==='history'&&<><section className="log">{pet.messages?.map((m,i)=><p key={i} className={m.author}><strong>{!!m.archived&&'Past chat · '}{m.author==='user'?'Ran':pet.nickname+' · '+provider(m)}</strong>{m.body}</p>)}
      {!pet.messages?.length&&'No messages yet'}{pending==='talk'&&<p>{draft[name]}<br/>Waiting for a reply…</p>}{fault&&<p>{fault}</p>}<div ref={bottom}/></section>
      <div className="foot">{pet.active&&<button onClick={()=>open("renew")}>New chat</button>}<button onClick={()=>pet.active?act('status'):open('pet')}>{pet.active?'↻ Sync':'Adopt'}</button></div></>}
   </aside>}
   <button className="corner left toy" onClick={()=>toggle('friends')} title="Treehouse pals" aria-label="Treehouse pals">🐾</button>
   <form className="toy" onSubmit={e=>{e.preventDefault();if(!pet.active||pet.hungry){open('pet');return say(pet.active?'Feed me first, please!':'Adopt a pet first.')}if(draft[name]?.trim()&&!working)act('talk',draft[name])}}>
    <button type="button" className="smile" title="Quick messages" aria-label="Quick messages" onClick={()=>toggle('quick')}>☻</button>
    <input maxLength={1800} aria-label="Chat" disabled={!!pending||teamed} placeholder={teamed?'The team is working…':working?'Working…':'Chat with '+pet.nickname+' · '+provider(pet)+'…'} value={draft[name]||''} onChange={e=>edit({...draft,[name]:e.target.value})}/>
    <button className="send" title={'Send to '+provider(pet)} aria-label={'Send to '+provider(pet)} disabled={!!pending||working||teamed}>➤</button>
   </form>
   <button className="corner right toy" onClick={()=>toggle('bag')} title="My backpack" aria-label="My backpack">🎒</button>
   {(toast||offline)&&<div className="toast">{offline?'Lost connection to the local server. Reconnecting…':toast}</div>}
  </>}
 </div>
}
createRoot(document.querySelector('#root')).render(<App/>)
