import Phaser from 'phaser'
import {frames,positions,custom} from './art'

export function startGame(parent,events){
  const sprites={}
  class Home extends Phaser.Scene {
    preload(){
      this.load.image('room','/art/room.png')
      this.load.image('sheet','/art/sprites.png')
      for(const [k,path] of Object.entries(custom)) this.load.image(k,path)
    }
    create(){
      this.add.image(0,0,'room').setOrigin(0).setDisplaySize(1585,992)
      for(const [key,frame] of Object.entries(frames))this.textures.get('sheet').add(key,0,...frame)
      const actor=(name,x,y,w)=>{
        const shadow=this.add.ellipse(0,0,w*.94,30,0x955011,.27)
        const art=this.add.image(0,7,'sheet',name).setOrigin(.5,1)
        const group=this.add.container(x,y,[shadow,art]).setDepth(y)
        const change=k=>{
          if(custom[k])art.setTexture(k)
          else art.setTexture('sheet',k)
          art.setScale(w/Math.max(art.width,art.height*.71))
        }
        change(name)
        sprites[name]={group,art,change}
        this.tweens.add({targets:art,y:0,duration:950+Math.random()*520,yoyo:true,repeat:-1,ease:'Sine.easeInOut'})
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
    update(){
      const {eating,workers}=events.current
      for(const key of Object.keys(positions)){
        const sprite=sprites[key]
        const pose=key==='Mochi'?(eating===key?'eat':workers.includes(key)?'work':key):key
        if(sprite.pose!==pose){sprite.change(pose);sprite.pose=pose}
      }
      const ran=sprites.Ran.group
      const label=document.querySelector('#ran')
      if(label){label.style.left=ran.x/15.85+'%';label.style.top=(ran.y+15)/9.92+'%'}
    }
  }
  return new Phaser.Game({type:Phaser.CANVAS,parent,width:1585,height:992,scene:Home,
    audio:{noAudio:true},banner:false,backgroundColor:'#64dcca',fps:{target:30,forceSetTimeOut:true}})
}
