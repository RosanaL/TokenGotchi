export function verdict(text){
 const v=JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,''))
 if(v?.approve!==true||typeof v.review!=='string'||!v.review.trim())throw Error('Review withheld: '+text.slice(0,400))
 return v.review
}

const contains=(path,file)=>path.endsWith('/')?file.startsWith(path):file===path
export function validateBrief(brief){
 if(typeof brief?.goal!=='string'||!brief.goal.trim()||brief.goal.length>800)throw Error('Enter a goal of 1–800 characters.')
 for(const who of ['Pip','Momo']){
   const {paths,task=''}=brief[who]||{}
   if(typeof task!=='string'||task.length>2000||!Array.isArray(paths)||!paths.length||paths.length>20||
     paths.some(p=>typeof p!=='string'||p.length>240||!/^([a-zA-Z0-9_][\w.-]*\/)*[a-zA-Z0-9_][\w.-]*\/?$/.test(p)||p.split('/').includes('node_modules')))
     throw Error('Give '+who+' relative paths like web/ or server.mjs.')
 }
 for(const p of brief.Pip.paths)for(const m of brief.Momo.paths)
   if(contains(p,m)||contains(m,p)||m===p+'/'||p===m+'/')throw Error('Give the two workers separate paths.')
}
export function checkFiles(who,paths,files){
 if(!files.length)throw Error(who+' produced no changes.')
 if(files.some(f=>!paths.some(p=>contains(p,f))))throw Error('Unexpected changes by '+who+': '+files.join(', '))
}
