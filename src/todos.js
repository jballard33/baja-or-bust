import * as T from 'three'
import { createProps } from './props.js'
import { paint } from './textures.js'
import { random } from './route.js'

const pi = Math.PI
const ivory = 0xfff6d7, plaster = 0xffeabf, mustard = 0xdd9d39, red = 0xb73b23
const iron = 0x263038, bronze = 0x986333, teak = 0x7f3522, dark = 0x362127, glass = 0x24434a
const pinks = [0xeb1160, 0xfd4192, 0xc91766, 0xff6e96]
const flowers = [0xff9128, 0xffc449, 0xe84e26, 0xffad43]
const flags = [0xf83878, 0xff9f18, 0x02b498, 0xee5224, 0x06acde, 0xffce0f, 0x9a43b0]

// The upper corners of an arcade bay. The open center lets the sky and the
// shadows of the gallery show through, even when looking along the street.
function curve(kind) {
  const p = new T.Shape()
  if (kind === 'wall') {
    p.moveTo(-.5,0); p.absarc(0,0,.5,pi,0,true)
    p.lineTo(.5,.5); p.lineTo(-.5,.5)
  } else if (kind === 'trim') {
    p.moveTo(-.5,0); p.absarc(0,0,.5,pi,0,true)
    p.lineTo(.425,0); p.absarc(0,0,.425,0,pi,false)
  } else {
    p.moveTo(-.5,0);p.absarc(0,0,.5,pi,0,true)
  }
  p.closePath()
  return new T.ExtrudeGeometry(p,{depth:1,bevelEnabled:false,curveSegments:10}).translate(0,0,-.5)
}

// A compact walkable-scale interpretation of the historic centre. Local +Z faces
// traffic coming into town. Keep the plaza open between the road and the mission.
export function createTodos() {
  const town = new T.Group()
  town.name = 'Centro Histórico · Todos Santos'
  const rng = random(11733)
  const choose = xs => xs[Math.floor(rng()*xs.length)]
  const props = createProps()
  const shapes = {
    block: new T.BoxGeometry(), post:new T.CylinderGeometry(.5,.5,1,10),
    pot:new T.CylinderGeometry(.5,.33,1,9), bell:new T.CylinderGeometry(.25,.5,1,12),
    cone:new T.ConeGeometry(.5,1,8), globe:new T.SphereGeometry(.5,12,8),
    bud:new T.IcosahedronGeometry(.5), arch:curve('wall'), trim:curve('trim'), cap:curve('cap'),
    palm:props.palm.children[0].geometry, yucca:props.yucca.children[0].geometry,
  }
  const batches = new Map()
  const local = new T.Object3D()
  let frame = new T.Matrix4()
  function at(x,y,z,angle,fn) {
    const parent = frame
    frame = parent.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,y,z))
    fn()
    frame = parent
  }
  function place(type,x,y,z,w,h,d,col,rx=0,ry=0,rz=0) {
    local.position.set(x,y,z)
    local.rotation.set(rx,ry,rz)
    local.scale.set(w,h,d)
    local.updateMatrix()
    if(!batches.has(type))batches.set(type,[])
    batches.get(type).push([new T.Matrix4().multiplyMatrices(frame,local.matrix),col])
  }
  const box = (...args) => place('block',...args)
  const post = (x,y,z,w,h,col) => place('post',x,y,z,w,h,w,col)
  const palm = (x,z,height,angle=1.7) => place('palm',x,.16,z,height*.106,height*.126,height*.106,0xffffff,0,angle)
  const agave = (x,y,z,size) => place('yucca',x,y,z,size,size,size,0xffffff,0,rng()*6)
  const facet = (x,y,z,w,h,d,c) => place('bud',x,y,z,w,h,d,c,0,rng()*pi)
  const lines = [], labels = [], pages = []
  function wire(a,b) {
    for(const v of [a,b])lines.push(...new T.Vector3(...v).applyMatrix4(frame).toArray())
  }
  // One alpha-tested atlas for all shop lettering, clock, cut paper and painted
  // landmark letters. The vertex coordinates are already in town space.
  const atlas = document.createElement('canvas')
  atlas.width=atlas.height=2048
  const pen=atlas.getContext('2d'), tiles=new Map()
  function tile(key,draw) {
    if(tiles.has(key))return tiles.get(key)
    const i=tiles.size, x=(i%4)*512, y=Math.floor(i/4)*128
    pen.save()
    pen.translate(x+256,y+64)
    pen.beginPath();pen.rect(-255,-63,510,126);pen.clip()
    draw(pen)
    pen.restore()
    const uv = [(x+1)/2048,1-(y+127)/2048,(x+511)/2048,1-(y+1)/2048]
    tiles.set(key,uv)
    return uv
  }
  function decal(x,y,z,w,h,uv,tilt=0){
    const [u,v,r,t]=uv
    for(const i of [0,1,2,2,3,0]){
      const right=i===1||i===2, top=i>1
      const p=new T.Vector3((right?.5:-.5)*w,(top?.5:-.5)*h,0)
      p.applyAxisAngle(new T.Vector3(0,0,1),tilt).add(new T.Vector3(x,y,z)).applyMatrix4(frame)
      labels.push(p.x,p.y,p.z)
      pages.push(right?r:u,top?t:v)
    }
  }
  function label(text,x,y,z,w,h,ink='#fff2bd',font='bold 98px Georgia'){
    const uv=tile(text+ink+font,c=>{
      c.textAlign='center';c.textBaseline='middle';c.font=font;c.fillStyle=ink
      c.fillText(text,0,5,495)
    })
    decal(x,y,z,w,h,uv)
  }
  function arch(x,y,z,width,height,opening,spring,depth,color,trim=ivory) {
    const ledge = (width-opening)/2
    const top=height-spring-opening/2
    if(top>.001)box(x,y+height-top/2,z,width,top,depth,color)
    place('arch',x,y+spring,z,opening,opening,depth,color)
    for(const k of [-1,1]) {
      const cx=x+k*(width-ledge)/2
      box(cx,y+(spring+opening/2)/2,z,ledge,spring+opening/2,depth,color)
      if(trim) {
        box(cx,y+spring-.047,z,ledge+.034,.11,depth+.12,trim)
        box(cx,y+spring-.144,z,ledge+.018,.048,depth+.076,trim)
      }
    }
    if(trim)place('trim',x,y+spring,z,opening/.85,opening/.85,depth+.09,trim)
  }
  function door(x,y,z,w,h,paint=teak,withGlass=false) {
    const r=w*.5
    box(x,y+(h-r)/2,z,w,h-r,.08,dark)
    place('cap',x,y+h-r,z,w,w,.08,withGlass?glass:dark)
    for(let k=-1;k<=1;k++)box(x+k*w*.31,y+h-r*.6,z+.06,.035,r*.76,.035,bronze,0,0,-k*.34)
    for(const k of [-1,1]){
      box(x+w*.246*k,y+(h-r)/2,z+.048,w*.48,h-r-.03,.046,paint)
      for(let j=0;j<3;j++){
        const py=y+(h-r)*(j+.5)/3
        box(x+w*.246*k,py,z+.078,w*.37,(h-r)*.27,.025,dark)
        box(x+w*.246*k,py,z+.094,w*.327,(h-r)*.242,.019,withGlass&&j?glass:paint)
      }
      post(x+k*.075,y+1.08,z+.135,.053,.22,bronze)
    }
  }
  function cornice(x,y,z,w,d,col=ivory) {
    box(x,y,z,w+.24,.14,d+.24,col)
    box(x,y-.113,z,w+.11,.09,d+.11,col)
  }
  // Clock and bells of Nuestra Señora del Pilar. The double arch faces the
  // plaza and the single bell apertures face the transverse street.
  function mission(){
    const clock=tile('clock',c=>{
      c.scale(4,1)
      c.fillStyle='#4f3025';c.beginPath();c.arc(0,0,63,0,pi*2);c.fill()
      c.fillStyle='#ffefc8';c.beginPath();c.arc(0,0,57,0,pi*2);c.fill()
      c.fillStyle='#3d2825';c.font='bold 17px Georgia';c.textAlign='center';c.textBaseline='middle'
      for(let i=1;i<=12;i++)c.fillText(i,44*Math.sin(i*pi/6),-44*Math.cos(i*pi/6))
      c.lineCap='round';c.strokeStyle='#392524';c.lineWidth=5;c.beginPath();c.moveTo(-21,-15);c.lineTo(0,0);c.lineTo(26,-19);c.stroke()
    })
    box(-6,4.75,-7.45,25.5,9.5,9.8,plaster)
    cornice(-6,9.57,-7.45,25.5,9.8)
    box(-6,.59,-7.45,25.59,.91,9.89,0xc99548)
    for(const x of [-17.8,-11.2,-5.6,5.95]){
      box(x,4.81,-2.48,1.02,9.28,.5,mustard)
      cornice(x,9.34,-2.48,1.06,.6)
      box(x,.68,-2.49,1.22,1.1,.69,ivory)
    }
    for(const x of [-14.5,-8.4,-4.2,4.15]){
      box(x,4.46,-2.37,1.98,3.45,.15,ivory)
      place('cap',x,6.18,-2.37,1.98,1.98,.15,ivory)
      box(x,4.51,-2.25,1.66,3.35,.1,glass)
      place('cap',x,6.18,-2.25,1.66,1.66,.1,glass)
      for(let j=0;j<3;j++)box(x,3.96+j*1.1,-2.18,1.67,.055,.045,ivory)
      box(x,4.86,-2.18,.048,4,.042,ivory)
    }
    // Cream and ochre bell tower with stepped faces and four genuine open galleries.
    arch(0,.19,0,5.35,4.9,2.24,2.57,.78,mustard)
    door(0,.22,-2.36,2.5,4.25)
    for(const k of [-1,1])box(2.3*k,2.6,-1.56,.74,4.94,2.36,mustard)
    cornice(0,5.08,-1.18,5.36,3.23)
    for(let i=0;i<2;i++){
      const base=5.14+i*3.17, span=5.02-.43*i, deep=3.09-.27*i, z=-1.2+deep/2
      for(const k of [-1,1]){
        arch(k*span/4,base,z,span*.5,3.04,1.19,1.87-i*.23,.48,mustard)
        at(k*(span/2-.239),base,-1.2,k*pi/2,()=>{
          arch(0,0,0,deep-.48,3.04,1.06,1.87-i*.23,.46,mustard)
        })
      }
      cornice(0,base+3.09,-1.2,span+.07,deep+.48)
    }
    box(0,12.56,-.064,3.84,2.45,.48,mustard)
    box(0,12.56,-2.38,3.84,2.45,.48,mustard)
    box(0,12.47,-1.24,3.84,.11,2.4,ivory)
    for(const k of [-1,1]){
      at(k*1.71,11.49,-1.22,k*pi/2,()=>{
        arch(0,0,0,2.36,2.3,1.25,1.33,.42,mustard)
        box(0,1.51,-.08,.08,.86,.08,bronze)
        place('bell',0,.99,-.08,.68,.56,.68,0x8e6941)
        post(0,.69,-.08,.77,.09,0xc49654)
        post(0,.61,-.08,.12,.18,0x543d27)
      })
    }
    box(0,12.52,.18,3.93,.093,.08,ivory)
    place('post',0,12.12,.26,1.83,.11,1.83,ivory,pi/2)
    decal(0,12.12,.327,1.57,1.57,clock)
    cornice(0,13.86,-1.22,3.9,2.88)
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=i*1.63,z=-1.2+j*1.08
      box(x,14.01,z,.35,.28,.35,ivory)
      place('globe',x,14.31,z,.39,.43,.39,ivory)
      place('cone',x,14.59,z,.24,.34,.24,ivory)
    }
    place('globe',0,13.85,-1.22,2.35,2.12,2.35,plaster)
    post(0,15.58,-1.22,.095,1.78,iron)
    box(0,15.9,-1.22,1.12,.088,.098,iron)
    for(let i=0;i<3;i++)box(0,.24+i*.1,1.36-i*.3,3.8-i*.28,.15,1.3,0xcdae80)
    // Side portal and period dentils.
    at(6.75,0,-7.5,pi/2,()=>{
      arch(0,.18,.04,5.6,5.9,2.65,3.33,.32,plaster)
      door(0,.18,.23,2.65,4.65)
      box(0,5.97,.26,6.25,.26,.6,ivory)
      for(let i=-11;i<=11;i++)box(i*.245,5.74,.35,.14,.26,.25,ivory)
      for(const k of [-1,1]) post(k*2.5,3.07,.41,.34,5.6,ivory)
      box(0,7.5,.07,1.79,2.82,.29,ivory)
      box(0,7.5,.24,1.36,2.59,.1,teak)
      for(const k of [-1,1])box(k*.30,7.49,.29,.54,2.39,.05,glass)
    })
  }

  // Iconic red-brick Hotel California facade with ground-floor colonial arcade & balconies.
  function hotelCalifornia() {
    const brick = 0xa93e28, brickDark = 0x8e311f, trim = ivory
    box(0, 4.45, -3.6, 16.4, 8.9, 7.2, brick)
    box(0, .6, -3.6, 16.55, 1.2, 7.35, brickDark)
    cornice(0, 8.95, -3.6, 16.5, 7.35, trim)
    // Stepped mission-style parapet crest above the main sign.
    box(0, 9.75, -.18, 8.6, 1.4, .55, brick)
    cornice(0, 10.48, -.18, 8.8, .75, trim)
    place('cap', 0, 10.52, -.18, 3.6, 2.2, .55, brick)
    // Ground-floor open arched portico along the street.
    for (let i = -2; i <= 2; i++) {
      arch(i * 3.15, .15, 0.85, 3.16, 4.15, 2.15, 2.2, .52, brick, trim)
      if (i % 2 === 0) door(i * 3.15, .15, -.05, 1.65, 3.1, teak, true)
    }
    box(0, 4.35, .42, 16.2, .22, 1.45, trim)
    // Second-floor Juliet balconies with wrought-iron railings and shutters.
    for (let i = -2; i <= 2; i++) {
      const bx = i * 3.15
      box(bx, 6.25, .06, 1.75, 2.75, .16, trim)
      box(bx, 6.22, .16, 1.38, 2.45, .1, glass)
      for (const s of [-1, 1]) box(bx + s * .86, 6.22, .22, .42, 2.45, .07, teak)
      // Balcony slab and iron bars.
      box(bx, 4.86, .52, 2.2, .16, .95, trim)
      box(bx, 5.72, .95, 2.18, .07, .07, iron)
      for (let b = -4; b <= 4; b++) post(bx + b * .24, 5.3, .95, .045, .82, iron)
      for (const s of [-1, 1]) box(bx + s * 1.06, 5.72, .52, .07, .07, .92, iron)
    }
    // Painted fascia sign & hanging lantern.
    box(0, 9.65, .16, 7.6, 1.05, .14, 0x3b1f1a)
    label('HOTEL CALIFORNIA', 0, 9.66, .25, 7.3, .9, '#ffdf88', 'bold 70px Georgia')
    label('TODOS SANTOS', 0, 4.65, 1.16, 4.2, .52, '#fff5d0', 'bold 64px Georgia')
    for (const lx of [-6.2, 6.2]) {
      box(lx, 4.7, 1.25, .1, .1, .6, iron)
      place('globe', lx, 4.42, 1.46, .34, .42, .34, 0xffe49c)
    }
  }

  // Row of colorful colonial art galleries, cafes, and bougainvillea overhangs.
  function galleryRow() {
    const shops = [
      { w: 7.4, h: 5.4, wall: 0xd96838, sign: 'GALERÍA BAJA', awning: 0x0f6d73 },
      { w: 6.8, h: 4.9, wall: 0xf1d18a, sign: 'CAFÉ DEL PILAR', awning: 0xb73b23 },
      { w: 7.2, h: 5.6, wall: 0x1b7c84, sign: 'TACOS & MEZCAL', awning: 0xe69528 },
    ]
    let cursor = -10.5
    for (const sh of shops) {
      const cx = cursor + sh.w * 0.5
      box(cx, sh.h * 0.5, -2.9, sh.w - .08, sh.h, 5.8, sh.wall)
      cornice(cx, sh.h + .05, -2.9, sh.w, 5.95, ivory)
      box(cx, .5, -2.9, sh.w + .04, 1.0, 5.9, 0x7c5a43)
      door(cx - sh.w * 0.18, .12, .02, 1.55, 2.95, teak, true)
      box(cx + sh.w * 0.22, 1.95, .04, 1.85, 1.75, .12, ivory)
      box(cx + sh.w * 0.22, 1.95, .11, 1.55, 1.48, .08, glass)
      // Striped canvas shade awning.
      for (let k = 0; k < 7; k++) {
        const aw = (sh.w - .6) / 7
        box(cx - (sh.w - .6) / 2 + (k + .5) * aw, 3.25, .82, aw, .09, 1.6, k % 2 ? sh.awning : ivory, .34)
      }
      box(cx, sh.h - .68, .08, sh.w - .9, .78, .12, 0x243339)
      label(sh.sign, cx, sh.h - .68, .16, sh.w - 1.1, .68, '#fff2c2', 'bold 66px Georgia')
      // Climbing magenta bougainvillea clusters on the corners.
      for (let b = 0; b < 7; b++) {
        facet(
          cx - sh.w * 0.45 + (rng() - .5) * 1.1,
          2.6 + b * .36,
          .32 + rng() * .4,
          .75 + rng() * .4,
          .55 + rng() * .3,
          .55,
          choose(pinks),
        )
      }
      cursor += sh.w
    }
  }

  // Plaza Pública cobblestone terrace, central colonial kiosko, benches, lamps & TODOS SANTOS letters.
  function plaza() {
    // Terracotta-and-stone raised plaza pad.
    box(-1.5, .09, -4.5, 30, .24, 24, 0xd8b182)
    box(-1.5, .21, -4.5, 26.8, .08, 20.6, 0xc98a5b)
    // Central whitewashed octagonal kiosko / bandstand.
    at(-2.5, .24, -6.2, 0, () => {
      post(0, .5, 0, 5.4, 1.0, 0xbfa17d)
      post(0, 1.06, 0, 5.7, .14, ivory)
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4
        const px = Math.cos(a) * 2.35, pz = Math.sin(a) * 2.35
        post(px, 2.65, pz, .18, 3.1, ivory)
        if (i !== 2) {
          const a2 = ((i + 1) * pi) / 4
          const mx = (px + Math.cos(a2) * 2.35) * .5, mz = (pz + Math.sin(a2) * 2.35) * .5
          box(mx, 1.56, mz, 1.8, .08, .08, iron, 0, -a - pi / 8)
          box(mx, 1.32, mz, 1.8, .06, .06, iron, 0, -a - pi / 8)
        }
      }
      post(0, 4.28, 0, 5.8, .22, ivory)
      place('cone', 0, 5.25, 0, 6.2, 1.85, 6.2, 0xb8482c)
      place('globe', 0, 6.32, 0, .55, .55, .55, mustard)
    })
    // Corner planters with palms, agaves, and bright marigolds/bougainvillea.
    for (const [px, pz] of [[-12.5, 2.2], [8.5, 2.2], [-12.5, -12.5], [8.5, -12.5]]) {
      box(px, .42, pz, 2.8, .55, 2.8, ivory)
      box(px, .68, pz, 2.3, .14, 2.3, 0x6b472d)
      palm(px, pz, 8.8 + rng() * 2.4, rng() * pi * 2)
      agave(px + .7, .74, pz + .6, .68)
      for (let f = 0; f < 5; f++) {
        facet(px + (rng() - .5) * 1.7, .92 + rng() * .3, pz + (rng() - .5) * 1.7, .48, .42, .48, choose(flowers))
      }
    }
    // Wrought-iron benches & vintage plaza lamp posts.
    for (const [bx, bz, rot] of [[-7.2, -1.8, 0.3], [2.4, -1.8, -0.3], [-7.2, -10.5, 2.8], [2.4, -10.5, -2.8]]) {
      at(bx, .24, bz, rot, () => {
        box(0, .5, 0, 2.1, .1, .56, teak)
        box(0, .86, -.24, 2.1, .46, .09, teak, -.15)
        for (const s of [-.85, .85]) box(s, .38, 0, .1, .76, .58, iron)
      })
    }
    for (const [lx, lz] of [[-8.6, 1.8], [4.2, 1.8], [-8.6, -9.8], [4.2, -9.8]]) {
      post(lx, 2.1, lz, .14, 3.8, iron)
      post(lx, .42, lz, .34, .6, iron)
      place('globe', lx, 4.18, lz, .48, .56, .48, 0xfff0b8)
    }
    // Famous colorful "TODOS SANTOS" landmark photo letters at the plaza edge.
    const word = 'TODOS SANTOS'
    const letterColors = [0xe83b5c, 0xff9f1a, 0x0aa896, 0x2684d4, 0xf25c29, 0x9b42b8]
    box(-1.6, .42, 4.3, 13.6, .42, 1.35, ivory)
    for (let i = 0; i < word.length; i++) {
      const ch = word[i]
      if (ch === ' ') continue
      const lx = -7.6 + i * 1.12
      const col = letterColors[i % letterColors.length]
      box(lx, 1.28, 4.3, .88, 1.38, .44, col)
      label(ch, lx, 1.28, 4.54, .82, 1.2, '#fff9e6', '900 108px Arial')
    }
  }

  // Colorful papel picado banners strung across the plaza promenade.
  function papelPicado() {
    const spans = [
      [[-12.5, 4.8, 1.5], [9.5, 5.1, 1.5]],
      [[-12.5, 5.2, -4.5], [9.5, 5.4, -4.5]],
      [[-12.5, 5.0, -10.5], [9.5, 5.2, -10.5]],
    ]
    const sheets = flags.map((hex, idx) =>
      tile('papel' + idx, (c) => {
        c.fillStyle = '#' + hex.toString(16).padStart(6, '0')
        c.fillRect(-160, -56, 320, 112)
        c.globalCompositeOperation = 'destination-out'
        c.beginPath()
        c.arc(0, 0, 26, 0, pi * 2)
        for (let k = -2; k <= 2; k++) c.arc(k * 58, 56, 18, 0, pi * 2)
        c.fill()
      }),
    )
    for (const [a, b] of spans) {
      const steps = 14
      let prev = null
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const sag = Math.sin(t * pi) * 0.85
        const pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t]
        if (prev) {
          wire(prev, pt)
          const mx = (prev[0] + pt[0]) * .5
          const my = (prev[1] + pt[1]) * .5 - .34
          const mz = (prev[2] + pt[2]) * .5
          decal(mx, my, mz, .92, .62, sheets[Math.abs(i + Math.round(a[2])) % sheets.length], (t - .5) * .12)
        }
        prev = pt
      }
    }
  }

  // Assemble the historic center layout: plaza in front, Mission overlooking from the left-back,
  // Hotel California angled to greet incoming highway traffic & plaza, gallery row on the west flank.
  plaza()
  at(-4.0, .15, -17.5, 0.06, mission)
  at(12.2, .15, -10.8, -0.42, hotelCalifornia)
  at(-15.4, .15, -4.8, pi / 2 - 0.18, galleryRow)
  papelPicado()

  // Bake instanced batches for high frame rates.
  const mat = new T.MeshLambertMaterial({ color: 0xffffff })
  const plantMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const color = new T.Color()
  for (const [type, list] of batches.entries()) {
    const isPlant = type === 'palm' || type === 'yucca'
    const mesh = new T.InstancedMesh(shapes[type], isPlant ? plantMat : mat, list.length)
    list.forEach(([matrix, hex], i) => {
      mesh.setMatrixAt(i, matrix)
      if (!isPlant) mesh.setColorAt(i, color.setHex(hex))
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    town.add(mesh)
  }

  // Overhead wires for papel picado.
  if (lines.length) {
    const wireGeo = new T.BufferGeometry()
    wireGeo.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
    town.add(new T.LineSegments(wireGeo, new T.LineBasicMaterial({ color: 0x3b2c25 })))
  }

  // Alpha-tested decal mesh for signs, mission clock, and cut-paper banners.
  if (labels.length) {
    const tex = new T.CanvasTexture(atlas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(labels, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(pages, 2))
    geo.computeVertexNormals()
    const decalMesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: T.DoubleSide }),
    )
    town.add(decalMesh)
  }

  return town
}
