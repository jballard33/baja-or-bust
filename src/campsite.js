import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { softDisc } from './textures.js'

// Camp is built in metres in the van's passenger-side coordinate system.
export function createCampsite(scene) {
  const group = new T.Group(),
    solids = []
  scene.add(group)
  function shape(geom, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = geom.index ? geom.toNonIndexed() : geom
    const colors = []
    const c = new T.Color(color)
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(c.r, c.g, c.b)
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    g.rotateX(rx)
    g.rotateY(ry)
    g.rotateZ(rz)
    g.translate(x, y, z)
    solids.push(g)
  }
  const box = (w, h, d, ...rest) => shape(new T.BoxGeometry(w, h, d), ...rest)
  const tube = (r, h, ...rest) => shape(new T.CylinderGeometry(r, r, h, 9), ...rest)
  const steel = 0x212a2c
  // Stripe-edged canvas awning with a telescoping frame.
  box(2.12, 0.043, 3.7, 0xe6bb77, 2.04, 2.668, 0.25, 0, 0, -0.139)
  for (const z of [-1.51, 2.01]) {
    box(2.1, 0.055, 0.07, steel, 2.03, 2.62, z, 0, 0, -0.139)
    // The inner legs support the canopy beside an open-top rig.
    tube(0.026, 2.74, steel, 1.24, 1.38, z)
    tube(0.026, 2.53, steel, 3.08, 1.29, z)
    tube(0.035, 1.04, 0xb2b4a7, 3.08, 0.54, z)
  }
  box(0.085, 0.13, 3.72, steel, 3.09, 2.49, 0.25)
  box(0.09, 0.042, 3.72, 0xdc622d, 3.1, 2.5, 0.25)
  const bulbs = new T.MeshBasicMaterial({ color: 0xffefa0 })
  for (let i = 0; i < 11; i++) {
    const z = -1.49 + i * 0.35,
      len = 0.08 + 0.16 * Math.sin((i * Math.PI) / 10)
    tube(0.009, len, steel, 3.07, 2.46 - len / 2, z)
    const bulb = new T.Mesh(new T.SphereGeometry(0.045, 8, 5), bulbs)
    bulb.position.set(3.07, 2.44 - len, z)
    group.add(bulb)
  }
  box(1.88, 0.026, 3.25, 0x944624, 2.09, 0.066, 0.24)
  for (let j = 0; j < 16; j++)
    box(1.88, 0.009, 0.069, [0xf9c674, 0xffe3b8, 0x135f5d, 0xe78745][j % 4], 2.09, 0.083, -1.26 + j * 0.2)
  for (let i = 0; i < 2; i++) {
    const z = -0.8 + i * 1.49
    for (const k of [-1, 1]) {
      for (const m of [-1, 1]) tube(0.018, 0.84, steel, 2.12, 0.32, z + 0.31 * k, 0, 0, 0.8 * m)
      box(0.57, 0.055, 0.058, 0x986542, 2.06, 0.656, z + 0.31 * k)
    }
    const fabric = i ? 0xd64725 : 0x19675c
    box(0.58, 0.057, 0.64, fabric, 2.11, 0.47, z)
    box(0.06, 0.67, 0.64, fabric, 1.761, 0.78, z, 0, 0, 0.19)
    box(0.06, 0.09, 0.64, 0xffdd8b, 1.728, 0.97, z, 0, 0, 0.19)
  }
  box(0.59, 0.39, 0.46, 0x4c9c9c, 2.35, 0.27, 1.58)
  box(0.63, 0.08, 0.49, 0xf5e5c6, 2.35, 0.475, 1.58)
  box(0.084, 0.13, 0.11, steel, 2.66, 0.38, 1.58)
  const fx = 2.24,
    fz = 3.37
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6
    shape(
      new T.IcosahedronGeometry(0.142 + (i % 3) * 0.018, 0),
      i % 2 ? 0x72564a : 0x887068,
      fx + 0.53 * Math.cos(a),
      0.18,
      fz + 0.53 * Math.sin(a),
      a,
      a,
    )
  }
  for (let j = 0; j < 5; j++) tube(0.087, 0.86, 0x462a1f, fx, 0.19 + j * 0.03, fz, Math.PI / 2, j * 1.4)
  // A folding trivet and enamel kettle go over the coals.
  const kettle=new T.Group()
  const enamel=new T.MeshStandardMaterial({color:0x256968,metalness:.25})
  const rim=new T.MeshStandardMaterial({color:0xbcb2a2,metalness:.4})
  function part(shape,x,y,z,material,tilt=0){
    const item=new T.Mesh(shape,material)
    item.position.set(x,y,z);item.rotation.z=tilt;kettle.add(item)
  }
  part(new T.CylinderGeometry(.19,.24,.32,20),0,.81,0,enamel)
  part(new T.CylinderGeometry(.14,.21,.045,20),0,.99,0,rim)
  part(new T.SphereGeometry(.04),0,1.035,0,steelMaterial())
  part(new T.TorusGeometry(.2,.015,6,18,Math.PI),0,.92,0,steelMaterial())
  part(new T.CylinderGeometry(.04,.077,.25,10),.264,.873,0,rim,-.97)
  function steelMaterial(){return new T.MeshStandardMaterial({color:steel})}
  for(let i=-1;i<=1;i++)part(new T.BoxGeometry(1.08,.034,.04),0,.64,.14*i,steelMaterial())
  for(const i of [-1,1])for(const z of [-.14,.14])part(new T.CylinderGeometry(.015,.018,.44,6),i*.42,.43,z,steelMaterial())
  kettle.position.set(fx,0,fz);group.add(kettle)
  const steam=Array.from({length:8},()=>{
    const puff=new T.Sprite(new T.SpriteMaterial({map:softDisc(),opacity:.25,transparent:true,depthWrite:false}))
    kettle.add(puff);return puff
  })
  const fixed = new T.Mesh(
    mergeGeometries(solids),
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }),
  )
  fixed.castShadow = fixed.receiveShadow = true
  group.add(fixed)
  const fire = []
  for (let j = 0; j < 9; j++) {
    const flame = new T.Mesh(
      new T.ConeGeometry(0.16, 0.68, 5),
      new T.MeshBasicMaterial({ color: [0xffd346, 0xff8e17, 0xff4d10][j % 3] }),
    )
    flame.position.set(fx + Math.sin(j * 2.4) * 0.19, 0.55, fz + Math.cos(j * 2.4) * 0.19)
    group.add(flame)
    fire.push(flame)
  }
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: softDisc(),
      color: 0xff7f27,
      opacity: 0.4,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  glow.position.set(fx, 0.76, fz)
  glow.scale.setScalar(2)
  group.add(glow)
  const lamp = new T.PointLight(0xff751d, 6, 4)
  lamp.position.set(fx, 0.8, fz)
  group.add(lamp)
  const porch=new T.PointLight(0xffb455,0,5)
  porch.position.set(2.58,2.26,.3)
  group.add(porch)
  return (van, active, time, pitchState) => {
    group.visible = active
    if (!active) return
    group.position.copy(van.position)
    group.rotation.copy(van.rotation)
    const heat=pitchState?Math.min(1,pitchState.heat*1.38):.84
    porch.intensity=(pitchState?.night||0)*7
    kettle.visible=pitchState?.phase==='fire'
    if(pitchState){
      group.rotation.z-=pitchState.roll*.012
      group.rotation.x+=pitchState.pitch*.009
      steam.forEach((p,i)=>{
        const h=(time*.89+i*.125)%1
        p.material.opacity=(1-h)*.48*Math.min(1,pitchState.boil/5)
        p.position.set(.35+h*.23,1.01+h*.86,Math.sin(i)*.06)
        p.scale.setScalar(.09+.32*h)
      })
    }
    glow.material.opacity=.5*heat
    fire.forEach((flame, i) => {
      flame.scale.y = 0.72 + 0.29 * Math.sin(time * 9 + i * 2) + 0.15 * Math.cos(time * 19 + i)
      flame.scale.y*=heat*(kettle.visible?.67:1)
      flame.visible=heat>.02
      flame.position.y = 0.33 + 0.31 * flame.scale.y
      flame.rotation.z = 0.22 * Math.sin(time * 5 + i * 3)
    })
    lamp.intensity = heat*(7 + Math.sin(time * 14) + 0.8 * Math.sin(time * 27))
  }
}
