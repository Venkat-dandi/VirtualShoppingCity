import React,{useEffect,useMemo} from 'react'
import {BoxGeometry,BufferGeometry,CanvasTexture,Color,Float32BufferAttribute,SphereGeometry,SRGBColorSpace} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const mint='#38ffe3',pink='#ff574b',gold='#ffb345',ink='#091628'
const machines=[[-1.5,mint],[0,gold],[1.5,pink]]

// The marquee and all three displays share one unlit texture atlas.
function artwork(){
  const canvas=document.createElement('canvas')
  canvas.width=1152
  canvas.height=416
  const ctx=canvas.getContext('2d')
  function rect(x,y,w,h,color){
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function type(text,x,y,size,color){
    ctx.fillStyle=color
    ctx.textAlign='center'
    ctx.font='italic 900 '+size+'px Arial, sans-serif'
    ctx.fillText(text,x,y)
  }
  rect(0,0,1152,416,ink)
  for(let i=0;i<6;i++){
    const w=205-24*i
    rect(0,22+i*15,w,8,i<3?mint:pink)
    rect(1152-w,22+i*15,w,8,i<3?mint:pink)
  }
  ctx.shadowBlur=18
  ctx.shadowColor=pink
  type('PULSE ARCADE',576,98,88,pink)
  type('PULSE ARCADE',576,91,88,'#fffde9')
  ctx.shadowBlur=0
  machines.forEach(([,color],i)=>{
    ctx.save()
    ctx.translate(384*i,128)
    ctx.beginPath()
    ctx.rect(0,0,384,288)
    ctx.clip()
    if(i===1){
      // Tall portal shares the atlas with the two flanking cabinets.
      ctx.scale(1,.5)
      for(let j=0;j<12;j++){
        const inset=150*(1-Math.pow(.8,j))
        ctx.shadowBlur=12
        ctx.strokeStyle=ctx.shadowColor=j%2?pink:mint
        ctx.lineWidth=4-j*.25
        ctx.beginPath()
        ctx.roundRect(6+inset,8+inset*1.4,372-inset*2,560-inset*2.8,20)
        ctx.stroke()
      }
      ctx.shadowBlur=0
      rect(35,108,314,335,ink)
      rect(142,147,100,100,gold)
      type('E',192,226,80,ink)
      type('ENTER',192,317,55,'white')
      type('DASH CARS',192,394,38,gold)
      ctx.restore()
      return
    }
    const sky=ctx.createLinearGradient(0,0,0,218)
    sky.addColorStop(0,ink)
    sky.addColorStop(1,i===2?'#983427':'#198e88')
    rect(0,0,384,288,sky)
    for(let j=0;j<60;j++)rect(j*71%384,j*137%209,3,3,'#ffffff99')
    const disc=(x,y,r,c)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    }
    disc(192,138,59,ink)
    if(i===2){
      disc(192,138,52,gold)
      ctx.strokeStyle=ink;ctx.lineWidth=6
      ctx.beginPath();ctx.ellipse(192,138,26,54,0,0,2*Math.PI);ctx.stroke()
      rect(189,85,6,106,ink);rect(139,135,106,6,ink)
    }else{
      disc(192,138,52,mint);disc(192,138,40,ink)
      disc(192,138,21,mint);disc(272,100,16,'white')
      for(let j=0;j<3;j++)rect(52,119+18*j,54+j*7,6,mint)
    }
    rect(0,210,384,78,ink)
    for(let j=0;j<288;j+=5)rect(0,j,384,1,'#0004')
    type(i===2?'SHOOTOUT':'FACE OFF',192,57,45,color)
    type(i===2?'HOOPS':'AIR HOCKEY',192,263,39,'#fffce8')
    ctx.restore()
  })
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  return map
}

function cabinets(){
  const pieces=[],screens=[]
  function part(geo,x,y,z,color){
    geo.translate(x,y,z)
    const col=new Color(color)
    const values=new Float32Array(geo.attributes.position.count*3)
    for(let k=0;k<values.length;k+=3)col.toArray(values,k)
    geo.setAttribute('color',new Float32BufferAttribute(values,3))
    pieces.push(geo)
  }
  function box(x,y,z,w,h,d,c){
    part(new BoxGeometry(w,h,d),x,y,z,c)
  }
  function face(x,y,z,w,h,u,v,du,dv){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute([
      x-w/2,y-h/2,z,x+w/2,y-h/2,z,x+w/2,y+h/2,z,x-w/2,y+h/2,z
    ],3))
    g.setAttribute('uv',new Float32BufferAttribute([
      u,v,u+du,v,u+du,v+dv,u,v+dv
    ],2))
    g.setIndex([0,1,2,0,2,3])
    screens.push(g)
  }
  box(0,2.56,0,4.58,.56,1.16,ink)
  face(0,2.56,.586,4.5,.5,0,288/416,1,128/416)
  for(const [index,[x,color]] of machines.entries()){
    if(index===1){
      box(0,1.14,-.58,1.64,2.28,.09,ink)
      face(0,1.14,-.53,1.55,2.26,1/3,0,1/3,288/416)
      for(let k=0;k<4;k++){
        const depth=.56-k*.29
        for(const s of [-1,1])box(s*.787,1.13,depth,.03,2.24,.045,k%2?pink:mint)
        box(0,2.23,depth,1.56,.03,.04,k%2?pink:mint)
        box(0,.02,depth,1.56,.03,.04,k%2?pink:mint)
      }
      continue
    }
    box(x,1.14,-.18,1.38,2.28,.88,ink)
    box(x,.53,.14,1.34,1.06,.68,'#242447')
    box(x,1.06,.40,1.4,.15,.48,ink)
    box(x,1.06,.639,1.39,.045,.02,color)
    box(x,2.18,.33,1.38,.18,.4,'#292549')
    box(x,2.11,.53,1.34,.035,.01,color)
    box(x,1.64,.26,1.21,.92,.025,color)
    face(x,1.64,.28,1.17,.88,index/3,0,1/3,288/416)
    for(const s of [-1,1]){
      box(x+s*.65,1.16,.32,.08,2.24,.26,ink)
      box(x+s*.65,1.16,.462,.025,2.16,.025,color)
      box(x+s*.32,.54,.49,.13,.23,.045,ink)
      box(x+s*.32,.57,.52,.025,.09,.02,gold)
    }
    box(x,.11,.49,1.24,.04,.02,color)
    box(x-.38,1.21,.52,.033,.17,.033,'#afb1c1')
    part(new SphereGeometry(.068,12,8),x-.38,1.3,.52,color)
    for(const [j,c] of [mint,pink,gold].entries())
      part(new SphereGeometry(.054,10,6),x+.13+j*.15,1.13,.51,c)
  }
  return {shell:mergeGeometries(pieces),display:mergeGeometries(screens),map:artwork()}
}

export default function ArcadeCabinets(){
  const {shell,display,map}=useMemo(cabinets,[])
  useEffect(()=>()=>{shell.dispose();display.dispose();map.dispose()},[shell,display,map])
  return <group name="Pulse Arcade" position={[-33,.1,4.85]} rotation-y={Math.PI}>
    <mesh geometry={shell}><meshBasicMaterial vertexColors toneMapped={false}/></mesh>
    <mesh geometry={display}><meshBasicMaterial map={map} toneMapped={false}/></mesh>
  </group>
}
