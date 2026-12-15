import {pixels,pathFor,source,paint,poseFor} from './pixels'
import {initial} from '../profiles.mjs'
import Phaser from 'phaser'
import {frames,positions,custom} from './art'

export function startGame(parent,events){
  const sprites={}
  class Home extends Phaser.Scene {
    preload(){
      for(const key of Object.keys(pixels))this.load.image(key,pathFor(key))
      this.load.image('room','/art/room.png')
      this.load.image('sheet','/art/sprites.png')
      for(const [k,path] of Object.entries(custom)) this.load.image(k,path)
    }
    create(){
      this.add.image(0,0,'room').setOrigin(0).setDisplaySize(1585,992)
      this.dusk=this.add.rectangle(0,0,1585,992,0x081345).setOrigin(0).setDepth(1).setAlpha(0)
      for(const [key,frame] of Object.entries(frames))this.textures.get('sheet').add(key,0,...frame)
      const actor=(name,x,y,w)=>{
        const shadow=this.add.ellipse(0,0,w*.94,30,0x955011,.27)
        const art=this.add.image(0,7,'sheet',name).setOrigin(.5,1)
        const group=this.add.container(x,y,[shadow,art]).setDepth(y)
        sprites[name]={group,art}
        if(name==='Ran'){
          if(custom.Ran)art.setTexture('Ran')
          art.setScale(w/Math.max(art.width,art.height*.71))
          this.tweens.add({targets:art,y:0,duration:950+Math.random()*520,yoyo:true,repeat:-1,ease:'Sine.easeInOut'})
        }else art.setVisible(false)
        return group
      }
      for(const [k,pos] of Object.entries(positions)) actor(k,...pos)
      const ran=actor('Ran',449,753,237)
      this.input.on('pointerdown',({x,y})=>{
        if(y<435||y>870||x<100||x>1480)return
        const endY=Math.max(y,x<390?660:510)
        sprites.Ran.art.setFlipX(x<ran.x)
        this.tweens.killTweensOf(ran)
        this.tweens.add({targets:ran,x,y:endY,duration:Math.min(1100,Math.hypot(ran.x-x,ran.y-endY)*2),
          onUpdate:()=>ran.setDepth(ran.y),ease:'Sine.easeOut'})
      })
    }
    update(time){
      const {pets=[],night,offset=0}=events.current
      this.dusk.setAlpha(Phaser.Math.Linear(this.dusk.alpha,night ? .55:0,.16))
      sprites.Momo.group.x=positions.Momo[0]-offset
      for(const [key,[,,width]] of Object.entries(positions)){
        const p=pets.find(p=>p.name===key)||{name:key,...initial(key)}
        const sprite=sprites[key]
        const pose=poseFor(p,events.current)
        const frame=source(p.shape,pose)
        const texture=frame+':'+p.color
        if(sprite.texture!==texture){
          if(!this.textures.exists(texture)){
            const src=this.textures.get(frame).getSourceImage()
            const canvas=paint(document.createElement('canvas'),src,p.shape,p.color)
            this.textures.addCanvas(texture,canvas).setFilter(Phaser.Textures.FilterMode.NEAREST)
          }
          sprite.texture=texture
          const art=sprite.art.setTexture(texture).setVisible(true)
          art.setScale(Math.round(width/art.width))
        }
        const hop=pose==='work'||pose==='eat'?250:500
        sprite.art.y=-(Math.floor(time/hop)%2)*sprite.art.scaleX
      }
      const ran=sprites.Ran.group
      const label=document.querySelector('#ran')
      if(label){label.style.left=ran.x/15.85+'%';label.style.top=(ran.y+15)/9.92+'%'}
    }
  }
  return new Phaser.Game({type:Phaser.CANVAS,parent,width:1585,height:992,scene:Home,
    audio:{noAudio:true},banner:false,backgroundColor:'#64dcca',fps:{target:30,forceSetTimeOut:true}})
}
