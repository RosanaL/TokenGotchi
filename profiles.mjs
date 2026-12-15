export const companies={codex:'OpenAI',claude:'Anthropic',gemini:'Google'}
export const routeKey=pets=>JSON.stringify(pets.map(p=>[p.name,p.agent,p.model]))
export const defaults={
  Mochi:['Captain','Cat','Peach'],
  Pip:['Developer','Seal','Sky'],
  Momo:['Tester','Bunny','Rose']
}
export const shapes=['Cat','Seal','Bunny']
export const colors={
  Rose:['#ffb3cb','#ff7aa2','#fff0f6'],
  Peach:['#ffa94d','#e07b2a','#ffe3b8'],
  Mint:['#7ae6be','#31af91','#dbfff2'],
  Sky:['#8fcfff','#438fc5','#d9f3ff'],
  Lilac:['#c4a2ff','#9265df','#f3eaff']
}
export function initial(name){
  const [agentName,shape,color]=Object.hasOwn(defaults,name)?defaults[name]:['Developer','Cat','Peach']
  return {nickname:name,agentName,shape,color}
}
export function validate(name,input,others){
  const {shape,color,model,agent}=input
  const clean=(s,n,label)=>{
    if(typeof s!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 _-]*$/.test(s.trim())||s.trim().length>n)
      throw Error(label+' needs 1–'+n+' characters. Use letters, numbers, spaces, _ or -.')
    return s.trim().replace(/ +/g,' ')
  }
  const nickname=clean(input.nickname,12,'Nickname')
  const agentName=clean(input.agentName,22,'Agent name')
  if(!shapes.includes(shape)||typeof color!=='string'||!Object.hasOwn(colors,color))throw Error('Choose a shape and color.')
  if(['Ran',...Object.keys(defaults).filter(k=>k!==name),...others].some(n=>n.toLowerCase()===nickname.toLowerCase()))
    throw Error('That nickname is taken. Try another one.')
  if(typeof agent!=='string'||!Object.hasOwn(companies,agent)||typeof model!=='string'||!model)throw Error('Choose an available model.')
  return {nickname,agentName,shape,color,agent,model}
}
export function profileStore(db){
  db.exec('CREATE TABLE IF NOT EXISTS pet_profiles(pet_id TEXT PRIMARY KEY REFERENCES pets ON DELETE CASCADE,nickname TEXT UNIQUE COLLATE NOCASE NOT NULL,agent_name TEXT NOT NULL,shape TEXT NOT NULL,color TEXT NOT NULL) STRICT')
  const find=db.prepare('SELECT nickname,agent_name AS agentName,shape,color FROM pet_profiles WHERE pet_id=?')
  const write=db.prepare('INSERT INTO pet_profiles VALUES(?,?,?,?,?) ON CONFLICT(pet_id) DO UPDATE SET nickname=excluded.nickname,agent_name=excluded.agent_name,shape=excluded.shape,color=excluded.color')
  return {
    read:(name,id)=>find.get(id)||initial(name),
    save:(id,p)=>write.run(id,p.nickname,p.agentName,p.shape,p.color),
    roster(){
      const rows=db.prepare('SELECT p.name,p.id,s.model,s.agent FROM pets p JOIN sessions s ON s.pet_id=p.id AND s.ended_at IS NULL').all()
      return Object.fromEntries(rows.filter(r=>Object.hasOwn(defaults,r.name)).map(r=>[r.name,{...this.read(r.name,r.id),agent:r.agent,model:r.model}]))
    }
  }
}
export function assignment(roster,actor){
  const labels=Object.entries(roster).map(([slot,p])=>[slot,p.nickname,p.agentName])
  return 'Your slot is '+actor+'. Roster data [slot, nickname, agent name]: '+JSON.stringify(labels)+'. Use nicknames for people and slot keys for routing and JSON. Labels do not change permissions.\n'
}
