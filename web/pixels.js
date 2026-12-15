import {colors} from '../profiles.mjs'
export const poses=['idle','work','hungry','eat','wait','happy','sleep']
export const pixels={Seal:'pip',Bunny:'momo',...Object.fromEntries(poses.map(k=>[k,'mochi-'+k]))}
export const source=(shape,pose='idle')=>shape==='Cat'?pose:shape
export const pathFor=key=>'/art/pets/'+pixels[key]+'.png'
const accents={Cat:[0xffa94d,0xe07b2a,0xffe3b8],Seal:[0x8fcfff],Bunny:[0xffb3cb,0xff7aa2]}

export function paint(canvas,image,shape,color){
  canvas.width=image.width
  canvas.height=image.height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const frame=ctx.getImageData(0,0,image.width,image.height)
  const data=frame.data
  const palette=colors[color].map(h=>parseInt(h.slice(1),16))
  for(let i=0;i<data.length;i+=4){
    const k=accents[shape].indexOf((data[i]<<16)|(data[i+1]<<8)|data[i+2])
    if(k<0||!data[i+3])continue
    const rgb=palette[k]
    data[i]=rgb>>16
    data[i+1]=(rgb>>8)&255
    data[i+2]=rgb&255
  }
  ctx.putImageData(frame,0,0)
  return canvas
}

export function poseFor(p,{eating,workers,happy}){
  if(eating===p.name)return 'eat'
  if(['waiting','blocked'].includes(p.state))return 'wait'
  if(workers.includes(p.name))return 'work'
  if(happy===p.name)return 'happy'
  return p.hungry?'hungry':'idle'
}
