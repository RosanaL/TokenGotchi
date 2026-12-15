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
const phases={planning:'队长分工',parallel:'并行分析',review:'交换初稿 · 交叉复核',summary:'汇总中',done:'已完成',failed:'未完成'}
function Step({s}){
 let output=s.output||''
 if(s.step==='plan'&&output){
   try{
     const plan=JSON.parse(output.replace(/^```(?:json)?\s*|\s*```$/gi,''))
     output='Pip · '+plan.Pip+'\nMomo · '+plan.Momo
   }catch{}
 }
 const elapsed=s.responded&&s.working?((s.responded-s.working)/1000).toFixed(1)+'s':''
 return <details className="step">
   <summary>{s.actor} · {s.title}<small>{({done:'✓ '+elapsed,running:'进行中',pending:'准备中',failed:'失败'})[s.state]}</small></summary>
   {s.issue&&<p>{s.issue}</p>}
   <p>{output.replaceAll('**','')}</p>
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
   <Art id={p.name}/><b>{p.name}</b>
   <small>{active?r.steps.find(s=>s.actor===p.name&&s.state==='running')?.title||'等候':!p.active?'待领养':p.pending?'待同步':fmt(p.remaining)}</small>
 </button>)}</section>
 {drafting?<section className="mission">
  <b>交给队长 Mochi</b>
  <textarea value={goal} onChange={e=>changeGoal(e.target.value)} placeholder="例如：为树屋设计新手引导，比较两种方案并检查风险。" maxLength={800} aria-label="小队目标"/>
  <small>只读讨论 · 6 次真实 Codex 对话。初稿与复核意见会在三只宠物间共享。每只至少 35k 预算。</small>
  {!data.orchestrator?<p>请在 Orca 终端运行 npm start</p>:missing?<button className="yellow" onClick={()=>pick(missing.name)}>去领养 {missing.name}</button>:
    !ready?<button disabled={!!pending} className="yellow" onClick={()=>act('prepare')}>补足小队预算 · {fmt(cost)}</button>:
    <button className="yellow" disabled={!!pending||!goal.trim()} onClick={()=>act('team',goal.trim())}>开始协作</button>}
  {!ready&&!missing&&<small>从背包分配至每只至少 40k，缺口 {fmt(Math.max(0,cost-data.pets[0].available))} 将添加为本地预算。</small>}
  {r&&<button className="link" onClick={()=>write(false)}>查看上轮成果</button>}
 </section>:<>
   <div className="sub">{phases[r.phase]} <small>{r.steps.filter(s=>s.state==='done').length}/6 {r.overlap>0?'· 并行 '+(r.overlap/1000).toFixed(1)+'s':''}</small></div>
   <section className="results" key={r.id}>
   {r.issue&&<p className="error">{r.issue}</p>}
   {final?.state==='done'&&<><b>★ Mochi 的汇总</b><p>{final.output.replaceAll('**','')}</p></>}
   <b>本轮目标</b><p>{r.objective}</p>
   {r.steps.map(s=><Step key={s.step} s={s}/>)}
   <small>{r.native} · {fmt(r.steps.reduce((n,s)=>n+(s.usage||0),0))} tokens</small>
   </section>
   {!active&&<button className="yellow" onClick={()=>write(true)}>＋ 新协作</button>}
 </>}
 </>
}

function App(){
 const [data,set]=state(),[name,select]=state('Mochi'),[panel,open]=state('pet'),[draft,edit]=state({}),
 [toast,notify]=state(''),[eating,eat]=state(''),[pending,wait]=state(''),[drag,dragging]=state(''),[offline,disconnect]=state(false)
 const [goal,changeGoal]=state(''),[compose,write]=state(false)
 const game=useRef(),events=useRef({workers:[]}),timer=useRef(),bottom=useRef(),version=useRef(0)
 const update=async(body)=>{
   const v=++version.current
   const r=await fetch(body?'/api/action':'/api/room',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
   const next=await r.json()
   if(!r.ok)throw Error(next.error||'无法读取树屋')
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
 const teamed=team?.finished===null
 const taskFor=k=>teamed&&team.steps.find(s=>s.actor===k&&s.state==='running')
 const workers=data?Object.keys(positions).filter(k=>taskFor(k)||data.busy[k]==='talk'||data.pets.find(p=>p.name===k)?.state==='working'):[]
 if(pending==='talk'&&!workers.includes(name))workers.push(name)
 events.current={eating,workers}
 const working=workers.includes(name)
 const pick=(n,p='pet')=>{if(!pending){select(n);open(p)}else say('请等当前操作完成')}
 async function act(action,value){
   if(pending)return
   wait(action)
   try{
     const next=await update({name,action,value,key:crypto.randomUUID()})
     const p=next.pets.find(x=>x.name===name)
     if(action==='team'){write(false);changeGoal('');open('team')}
     if(action==='prepare')say('已分配本地预算，不涉及购买')
     if(action==='feed'){eat(name);setTimeout(()=>eat(''),1800);say(name+' 吃了'+foodNames[value]+'  +'+fmt(data.foods[value])+' tokens'); open('pet')}
     if(action==='grant'){say('背包 +50,000 tokens');open('pet')}
     if(action==='talk'){edit(d=>({...d,[name]:''}));open('history')}
     if(action==='renew'){say('已开启新会话，旧对话仍可查看');open('pet')}
     if(action==='hatch')say('欢迎回家，'+name+'！')
     if(action==='status')say(p.reason||'已同步 Orca')
   }catch(e){if(action==='talk')open('history');say(e.message==='insufficient pantry'?'背包不足，请先补充预算':e.message)}
   finally{wait('');dragging('')}
 }
 function feed(k){
   dragging('')
   if(!data.foods[k]||!pet.active)return
   if(pet.remaining+data.foods[k]>pet.capacity)return say('饭碗装不下啦，换一份小点的吧')
   if(data.foods[k]>pet.available){open('bag');return}
   act('feed',k)
 }
 const toggle=p=>open(panel===p?'':p)
 const drop={onDragOver:e=>e.preventDefault(),onDrop:e=>{e.preventDefault();if(drag)feed(drag)}}
 const message=pet?.messages?.findLast(m=>!m.archived&&m.author==='assistant')?.body
 const fault=data?.errors[name]||pet?.reason
 const status=!pet?.active?'待领养':working?'工作中':fault?'需处理':pet.pending?'同步中':pet.hungry?'饿了':pet.state==='waiting'||pet.state==='blocked'?'等你确认':'可工作'
 return <div className="stage">
  <div ref={game} id="game"/><Logo/>
  {!pet?<div className="toast">{offline?'连接失败，请检查本机服务':'正在回家…'}</div>:<>
  <header><button className="toy launchTeam" onClick={()=>{write(!team);toggle('team')}}>{teamed?'协作中…':'小队协作'}</button><button className="toy" title="聊天记录" onClick={()=>toggle('history')}>✉</button>
    <button className="toy balance" onClick={()=>toggle('bag')} title="补充本地预算"><b>★</b>{fmt(pet.available)} <em>＋</em></button></header>
  <span id="ran" className="tag">Ran</span>
  {data.pets.map(p=>{
    const [x,y,w]=positions[p.name]
    const chosen=p.name===name
    return <button key={p.name} aria-label={'查看 '+p.name} className={'actor '+(chosen?'selected ':'')+(chosen&&drag?'target':'')}
      style={{left:x/15.85+'%',top:y/9.92+'%',width:w/15.85+'%',height:w*.083+'%'}}
      onClick={()=>pick(p.name)} {...chosen?drop:{}}>
      <span className="tag">{p.name}{!p.active?' ＋':''}</span>
      {taskFor(p.name)?<span className="bubble">{taskFor(p.name).title}…</span>:chosen&&!teamed&&<span className="bubble">{eating===name?'好吃！':!p.active?'带我回家吧！':working?'正在工作…':fault?'点击信封查看问题':p.hungry?'想吃饭团了…':message?message.replaceAll('**','').slice(0,24)+(message.length>24?'…':''):'你好，Ran！'}</span>}
    </button>
  })}
  <button className={'bowl '+(drag?'target':'')} title="喂食" onClick={()=>open('pet')} {...drop}>♥</button>
  {panel&&<aside className={'toy card '+panel}>
    <h2>{({team:'树屋小队',pet:name,bag:'我的背包',history:'与 '+name+' 对话',friends:'树屋伙伴',quick:'快捷消息',renew:'新会话'})[panel]}</h2>
    <button className="close" title="关闭" onClick={()=>open('')}>×</button>
    {panel==='team'&&<Board {...{data,act,compose,write,goal,changeGoal,pending,pick}}/>}
    {panel==='pet'&&<>
     <section className="profile"><div className="avatar"><Art id={name}/></div>
       <div className="info"><strong>Codex</strong> <small>{status}</small>
       {pet.active?<><div>饥饿值 <b>{pet.hunger}%</b></div>
       <div className="meter"><div style={{width:pet.hunger+'%'}}/></div>
       <div>饭碗 <b>{fmt(pet.remaining)} / 50k</b></div>
       <div className="meter green"><div style={{width:Math.max(0,pet.remaining/500)+'%'}}/></div></>:<p>领养会创建独立的 Orca 会话。</p>}</div>
     </section>
     {pet.active?<><div className="sub">零食袋 <small>点击或拖给 {name}</small></div>
     <section className="foods">{Object.entries(data.foods).map(([k,n])=>
       <button draggable key={k} title={foodNames[k]+' +'+fmt(n)} onDragStart={e=>{dragging(k);e.dataTransfer.setData('text/plain',k)}} onDragEnd={()=>dragging('')} onClick={()=>feed(k)}>
         <Art id={k}/>{foodNames[k]} +{n/1000}k</button>)}</section>
     <div className="foot">已用 {fmt(pet.used)} tokens <button onClick={()=>act('status')}>↻ 同步</button></div></>:
     <button className="yellow" disabled={!!pending} onClick={()=>act('hatch')}>{pending?'正在孵化…':'领养 '+name}</button>}
    </>}
    {panel==='renew'&&<section><p>为 {name} 新建 Codex 对话？宠物、预算和旧消息都会保留。新会话没有旧对话上下文。</p><button className="yellow" disabled={!!pending} onClick={()=>act('renew')}>确认新建</button></section>}
    {panel==='bag'&&<section><h3>可分配 {fmt(pet.available)} tokens</h3>
      <p>草莓 +5k　饭团 +25k　便当 +50k</p><p>饭碗上限 50k，低于 16k 要先喂食。补充的是本地预算，不会购买或重置模型额度。</p>
      <button disabled={!!pending} className="yellow" onClick={()=>act('grant')}>补充 50,000 tokens</button>
      <button className="link" onClick={()=>open('pet')}>返回宠物卡</button></section>}
    {panel==='friends'&&<section>{data.pets.map(p=><button className="friend" key={p.name} onClick={()=>pick(p.name)}><Art id={p.name}/>{p.name}<small>{p.active?fmt(p.remaining)+' tokens':'待领养'}</small></button>)}</section>}
    {panel==='quick'&&<section>{['今天我们做什么？','帮我总结一下进度','下一步需要我做什么？','辛苦啦，休息一下吧！'].map(s=><button className="friend" key={s} onClick={()=>{edit({...draft,[name]:s});open('pet')}}>{s}</button>)}</section>}
    {panel==='history'&&<><section className="log">{pet.messages?.map((m,i)=><p key={i} className={m.author}><strong>{!!m.archived&&'旧会话 · '}{m.author==='user'?'Ran':name}</strong>{m.body}</p>)}
      {!pet.messages?.length&&'还没有对话'}{pending==='talk'&&<p>{draft[name]}<br/>正在等待回复…</p>}{fault&&<p>{fault}</p>}<div ref={bottom}/></section>
      <div className="foot">{pet.active&&<button onClick={()=>open("renew")}>新会话</button>}<button onClick={()=>pet.active?act('status'):open('pet')}>{pet.active?'↻ 同步':'领养'}</button></div></>}
   </aside>}
   <button className="corner left toy" onClick={()=>toggle('friends')} title="树屋伙伴">🐾</button>
   <form className="toy" onSubmit={e=>{e.preventDefault();if(!pet.active||pet.hungry){open('pet');return say(pet.active?'先给我喂点吃的吧':'请先领养宠物')}if(draft[name]?.trim()&&!working)act('talk',draft[name])}}>
    <button type="button" className="smile" title="快捷消息" onClick={()=>toggle('quick')}>☻</button>
    <input maxLength={1800} aria-label="聊天" disabled={!!pending||teamed} placeholder={teamed?'小队协作中…':working?'正在工作…':'和 '+name+' 聊聊…'} value={draft[name]||''} onChange={e=>edit({...draft,[name]:e.target.value})}/>
    <button className="send" title="发送到 Orca Codex" disabled={!!pending||working||teamed}>➤</button>
   </form>
   <button className="corner right toy" onClick={()=>toggle('bag')} title="我的背包">🎒</button>
   {(toast||offline)&&<div className="toast">{offline?'本地服务断开，正在重连':toast}</div>}
  </>}
 </div>
}
createRoot(document.querySelector('#root')).render(<App/>)
