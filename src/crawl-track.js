import * as T from 'three'
import { random,clamp } from './route.js'
import { paint,softDisc } from './textures.js'
import { atmosphere } from './sky.js'
import { createProps } from './props.js'

const {sin,cos,abs,min,max,sqrt,PI}=Math
const soft = t => clamp(t)**2*(3-2*clamp(t))
const ramp = (s,start,length) => soft((s-start)/length)
const bell = (s,c,w)=>max(0,1-((s-c)/w)**2)**2

// Each pin is the centre of an opening in metres, with its usable width.
// The dirt ruts follow the same spline that locates these pairs of flags.
const pins=[[0,0],[17,3.6],[36,-3.4],[56,-7.6],[77,1],[96,7.1],[116,.7],[136,-6.9],[155,.1],[176,7],[195,2]]
export const length=pins.at(-1)[0]
export function path(s) {
  let i=1
  while(i<pins.length-1&&s>pins[i][0])i++
  const [a,x]=pins[i-1],[b,y]=pins[i]
  const before=pins[max(0,i-2)][1],after=pins[min(i+1,pins.length-1)][1]
  const t=clamp((s-a)/(b-a))
  const v=(y-before)*.5, w=(after-x)*.5
  return x+t*(v+t*(3*(y-x)-2*v-w+t*(2*(x-y)+v+w)))
}
export const heading=s=>Math.atan((path(s+1)-path(s-1))/2)
export const gates=pins.slice(1).map(([s,x],i)=>({s,x,half:[2.75,2.36,2.2,2.38,2.05,2.4,2.14,2.28,2.17,3][i]}))

// Sculpt a rocky centre, a face of exposed ledges, a sidehill, and two
// short soft washes. All wheel and body contacts sample this very surface.
function relief(s) {
  return 9+s*.046+3.35*ramp(s,19,14)+5.1*ramp(s,41,13)-2.7*ramp(s,64,12)+
    6.9*ramp(s,81,14)-4.3*ramp(s,99,14)+5.4*ramp(s,120,12)+
    3.2*ramp(s,139,12)+5.9*ramp(s,160,13)+2.3*ramp(s,181,9)
}
export const sand = s=>max(bell(s,68,9),bell(s,111,7))
const stones=[]
const bins=Array.from({length:240},()=>[])
function rock(s,offset,w,d,h) {
  const stone={s,x:path(s)+offset,w,d,h}
  stones.push(stone)
  for(let k=Math.floor(s-d)-1;k<=s+d+1;k++) bins[k+15]?.push(stone)
}
// Hard steps have a lower shoulder. A careful line clears them on stock tires.
for(const spec of [
 [9,2.55,1.56,1.63,1.41],[12,-3.14,1.66,1.68,1.2],[18,-.91,.76,1.52,.36],
 [24,-2.45,1.42,2.26,1.48],[28,.72,1.62,2.7,.49],[30,3.4,1.7,2.4,1.88],
 [38,-2.8,1.93,2.45,1.4],[42,2.86,1.85,2.4,2.09],[46,-1.81,1.48,1.65,.81],
 [50,.45,1.25,2.37,.55],[55,2.74,1.91,2.09,1.59],[61,-2.77,1.78,2.4,1.65],
 [73,2.87,1.43,1.63,1.8],[81,-2.8,1.9,2.63,1.99],[84,1.09,1.5,1.92,.46],
 [89,-.96,1.4,1.7,.41],[92,2.59,1.48,1.94,1.55],[98,-2.63,1.82,2.4,1.17],
 [102,-.96,.95,1.17,.42],[105,2.72,1.73,1.64,1.76],[114,-3.1,2.1,3.5,1.79],
 [120,2.46,1.79,3.1,1.33],[124,-.84,1.71,2.3,.55],[127,-2.64,1.85,2.2,1.48],
 [131,.83,.96,1.41,.33],[137,2.56,1.9,2.51,1.3],[144,-2.26,1.75,2.36,1.71],
 [150,1.47,1.79,1.97,.69],[157,2.76,1.72,2.23,1.24],[161,-2.72,1.55,2.24,1.35],
 [165,.82,1.45,2.42,.59],[169,-.86,1.4,2.03,.57],[175,2.28,1.36,2.36,1.55],
 [182,-2.05,1.48,2.48,1.37],[187,1.48,1.19,1.59,.82],[189,-.79,1.15,1.64,.41]
]) rock(...spec)
const rng=random(259)
for(let i=0;i<165;i++){
  const s=4+rng()*191,side=rng()<.5?-1:1
  const scale=.22+rng()*.88
  rock(s,side*(2.92+rng()*3.5),scale,scale*1.15,scale*(.61+rng()*.63))
}
for(let i=0;i<128;i++){
  const s=4+rng()*190,d=.21+rng()*.28
  rock(s,(rng()-.5)*4.9,d,d*1.45,d*(.18+rng()*.19))
}

function surface(x,s,tint) {
  const u=x-path(s),d=abs(u)
  const edge=max(0,d-3.85)
  const bank=(.067*sin(s*.207)+.22*bell(s,48,11)-.24*bell(s,104,9)+.255*bell(s,146,13))*u
  const trail=bell(d,.978,.38)
  const rough=.037*sin(2.16*x+1.38*s)+.028*sin(s*3.72-x*.84)+.058*sin(.74*s+2.05*x)
  const shelves=(bell(s,49,8)+bell(s,88,8)+bell(s,126,8)+bell(s,167,7))*
    (.068*sin(s*2.28+x*.36)+.036*sin(s*4.5+x*.63))
  const road=relief(s)+rough+bank+shelves-.058*trail
  let protrusion=0
  if(d<8) for (const r of bins[Math.floor(s)+15]||[]) {
    const dx=(x-r.x)/r.w,dy=(s-r.s)/r.d
    const q=dx*dx+dy*dy
    if(q>=1)continue
    const b=min(1-q*.37,1.48*(1-q))*(1+.09*dx+.094*dy+.042*sin(dx*5+dy*4))
    protrusion=max(protrusion,r.h*b)
  }
  if(tint) {
    const light=.81+.1*sin(.8*s+.92*x)+.086*cos(3.1*x-s*.6)+.073*sin(x*9.34+s*13.84)
    tint.set(0xe5ad71).lerp(new T.Color(0xb0734e),clamp((d-1.34)*.4))
    tint.lerp(new T.Color(0xffc67b),sand(s)*.68)
    tint.multiplyScalar(light*(1-.21*trail))
    if(protrusion>.012){
      const tintRock=new T.Color(protrusion>.34?0x9c624d:0xaa7857)
      tintRock.multiplyScalar(.68+.19*sin(x*4.17+s*8.73)+.38*min(1,protrusion))
      tint.lerp(tintRock,clamp(13*protrusion))
    }
  }
  return road+protrusion+edge*(.8+.26*sin(.38*s+.3*x)+.23*cos(s*.126))
}
export const ground=(x,s)=>surface(x,s,null)

function dustTexture(rng) {
  const tex=paint(512,512,(c,n)=>{
    c.fillStyle='#faf4e9';c.fillRect(0,0,n,n)
    for(let i=0;i<25000;i++){
      c.fillStyle=rng()<.5?'#62351b29':'#fff8cc4a'
      c.fillRect(rng()*512,rng()*512,rng()*2+.7,rng()*3)
    }
    for(let i=0;i<750;i++){
      const x=rng()*512,y=rng()*512,r=rng()**4*6+.4
      c.fillStyle='#45271159';c.beginPath();c.ellipse(x,y,r,.71*r,rng(),0,2*PI);c.fill()
      c.fillStyle='#ffd99e8f';c.beginPath();c.ellipse(x-.71,y-.81,.91*r,.52*r,rng(),0,2*PI);c.fill()
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

function terrain(scene,rng) {
  const texture=dustTexture(rng)
  const mat=new T.MeshStandardMaterial({map:texture,vertexColors:true,flatShading:true,roughness:.96})
  const color=new T.Color()
  for(let sector=0;sector<11;sector++) {
    const cols=72,rows=103
    const g=new T.PlaneGeometry(1,1,cols,rows)
    const pos=g.attributes.position,uv=g.attributes.uv
    const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3)
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const index=j*(cols+1)+i
      const u=(i/cols-.5)*2
      const s=-14+sector*21+j/rows*21+(j&&j<rows?(rng()-.5)*.129:0)
      const x=path(s)+5.46*u+u**13*20+(j&&j<rows?(rng()-.5)*.073:0)
      pos.setXYZ(index,x,surface(x,s,color),-s)
      uv.setXY(index,x/5,s/5)
      colors.setXYZ(index,color.r,color.g,color.b)
    }
    g.setAttribute('color',colors)
    // PlaneGeometry's row order points down when increasing s travels toward -Z.
    const indices=g.index.array
    for(let j=0;j<indices.length;j+=3) {
      const tmp=indices[j];indices[j]=indices[j+1];indices[j+1]=tmp
    }
    const tile=new T.Mesh(g,mat)
    tile.receiveShadow=tile.castShadow=true
    scene.add(tile)
  }
}

// Broken basalt and sandstone pillars with dark horizontal mineral seams.
function mesas(scene,rng) {
  const p=[],colors=[],uv=[]
  for(let i=0;i<154;i++){
    const side=i%2?1:-1, s=-15+rng()*245
    const far=i>92
    const w=far?8+rng()*15:2+rng()*4.7
    const x=path(s)+side*(w+(far?19+rng()*37:6.6+rng()*6))
    const base=relief(s)-5.5
    const h=far?21+rng()*31:8+rng()*10+4*sin(s*.11)
    const n=9
    const outline=Array.from({length:n},(_,k)=>{
      const a=(k+rng()*.33)*PI*2/n,r=.85+rng()*.19
      return [w*r*cos(a),w*r*sin(a)]
    })
    const bands=[[0,1.21,0x82452f],[.38,1,0xc37951],[.48,.97,0x925238],
      [.5,.89,0xc57c52],[.74,.85,0xbd714b],[.77,.79,0x9b5136],[.93,.71,0xd38050],[1,.53,0xe9a16c],[1.03,0,0xeba574]]
    let last
    for(const [v,r,c] of bands) {
      const ring=outline.map(([dx,dz])=>[x+dx*r+v*.35,base+h*(v+(rng()-.5)*.031),-s+dz*r])
      if(last)for(let j=0;j<n;j++){
        const k=(j+1)%n
        const tint=new T.Color(c).multiplyScalar(.73+rng()*.41)
        for(const pt of [last[j],ring[j],ring[k],ring[k],last[k],last[j]]) {
          p.push(...pt);colors.push(tint.r,tint.g,tint.b);uv.push((pt[0]+pt[2])/9,pt[1]/9)
        }
      }
      last=ring
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  const cliffs=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:dustTexture(rng)}))
  cliffs.receiveShadow=true
  scene.add(cliffs)
}

function plants(scene,rng) {
  const props=createProps(),dummy=new T.Object3D()
  for(const [key,n,scale] of [['cactus',62,1],['prickly',119,.91],['yucca',100,.94],['grass',620,.96],['rock',710,.24],['scrub',118,.86]]){
    const model=props[key].children[0]
    const group=new T.InstancedMesh(model.geometry,model.material,n)
    for(let i=0;i<n;i++){
      const s=rng()*219-7
      let d=key==='rock' && i%3===0 ? rng()*3.5 : (key==='cactus'?4.3:3.22)+rng()*4.6
      const x=path(s)+(rng()<.5?-d:d)
      const r=scale*(.5+rng()*.89)*(d<3.5?.49:1)
      dummy.position.set(x,ground(x,s)-.03,-s)
      dummy.scale.set(r,r*(key==='rock'?.57:1),r)
      dummy.rotation.y=rng()*PI*2
      dummy.updateMatrix()
      group.setMatrixAt(i,dummy.matrix)
    }
    group.castShadow=key!=='grass'
    group.receiveShadow=true
    scene.add(group)
  }
}

function markers(scene) {
  const metal=new T.MeshStandardMaterial({color:0x262128})
  const pole=new T.CylinderGeometry(.036,.054,2.75,8)
  const flags=[]
  for(const [i,gate] of gates.entries()) {
    const finish=i===gates.length-1
    const map=paint(128,512,(c)=>{
      c.fillStyle=finish?'#f8e8c8':'#ffad0a';c.fillRect(0,0,128,512)
      c.fillStyle='#382713'
      for(let j=0;j<4;j++) for(let k=0;k<4;k++) if((j+k)%2===0)c.fillRect(j*32,k*32,32,32)
      c.font='900 88px Arial';c.textAlign='center'
      c.fillText(String(i+1),64,249,111)
      for(let k=0;k<3;k++){
        const y=318+k*68
        c.beginPath();c.moveTo(12,y);c.lineTo(64,y-34);c.lineTo(116,y);c.lineTo(116,y+31);c.lineTo(64,y-3);c.lineTo(12,y+31);c.fill()
      }
    })
    const fabric=new T.MeshBasicMaterial({map,side:T.DoubleSide})
    const group=new T.Group()
    for(const side of [-1,1]) {
      const x=gate.x+side*gate.half,s=gate.s,y=ground(x,s)
      const shaft=new T.Mesh(pole,metal)
      shaft.position.set(x,y+1.28,-s)
      shaft.castShadow=true;group.add(shaft)
      const banner=new T.Mesh(new T.PlaneGeometry(.57,2.26),fabric)
      banner.position.set(x+side*.285,y+1.479,-s)
      banner.rotation.y=-heading(s)
      group.add(banner)
    }
    scene.add(group)
    flags.push(fabric)
  }
  return flags
}

export function canyon(scene) {
  const rng=random(1854)
  scene.fog=new T.FogExp2(0xffce99,.015)
  scene.add(new T.HemisphereLight(0xfff7de,0xe29d79,1.7))
  const key=new T.DirectionalLight(0xffe1ae,2.11)
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:.5,far:105})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.022
  key.shadow.bias=-.00022
  scene.add(key,key.target)
  const sky=atmosphere(scene)
  terrain(scene,rng)
  mesas(scene,rng)
  plants(scene,rng)
  const flags=markers(scene)
  const haze=softDisc()
  const dust=Array.from({length:24},()=>{
    const m=new T.Sprite(new T.SpriteMaterial({color:0xffce91,map:haze,opacity:.23,depthWrite:false}))
    scene.add(m)
    m.visible=false
    return {m,t:1}
  })
  return (camera,t,dt,state)=>{
    const {x,s,y,gate,speed,angle}=state
    key.position.set(x-25,y+36,-s+1)
    key.target.position.set(x,y,-s-7)
    sky(camera,t,.22,s,0)
    flags.forEach((m,i)=>m.color.set(i<gate?0x42eda0:0xffffff))
    for(const puff of dust) {
      const sprite=puff.m
      puff.t+=dt*1.72
      if(puff.t>1 && abs(speed)>.92 && rng()<.11) {
        puff.t=0
        const side=rng()<.5?-1:1
        sprite.position.set(x-sin(angle)*1.73+side*.96,y+.25,-s+cos(angle)*1.73)
      }
      sprite.visible=puff.t<=1
      if(sprite.visible){
        sprite.position.y+=dt*.68
        sprite.material.opacity=(1-puff.t)*min(.3,.035*abs(speed)+.18*sand(s))
        sprite.scale.setScalar(.35+puff.t*1.28)
      }
    }
  }
}
