import * as T from 'three'
import { random, clamp, shore } from './route.js'

const noise = `
float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3 += dot(p3,p3.yzx + 33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.14)*.27+noise(p*4.3)*.12+noise(p*8.6)*.06;}
`
const vertexShader = `
varying vec3 v;
void main(){
  v=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
}`

export function atmosphere(scene) {
  const uniforms = {
    time: { value: 0 },
    sun: { value: new T.Vector3(-0.76, 0.17, -0.65).normalize() },
    dusk: { value: 0 }, night: {value:0},
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(1400, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader,
      uniforms,
      fragmentShader: `varying vec3 v;
    uniform float time,dusk,night;
    uniform vec3 sun;
    ${noise}
    void main(){
      vec3 d=normalize(v-cameraPosition);
      float h=max(0.,d.y);
      float dist=distance(d,sun);
      vec3 bottom=mix(vec3(1.,.868,.659),vec3(1.,.542,.31),dusk);
      vec3 top=mix(vec3(.075,.505,.726),vec3(.095,.21,.424),dusk);
      vec3 col=mix(bottom,mix(vec3(.378,.786,.881),vec3(.735,.487,.5),dusk),smoothstep(-.05,.24,h));
      col=mix(col,top,smoothstep(.07,.49,h));
      col+=vec3(.43,.25,.062)*exp(-dist*3.7);
      if(h>.014){
        vec2 uv=d.xz/(h+.05)*vec2(1.1,2.2)+vec2(1.5+time*.005,0.);
        float n=fbm(uv);
        float a=smoothstep(.51,.72,n)*smoothstep(.02,.115,h);
        vec3 cloud=mix(vec3(1.,.969,.862),vec3(1.,.71,.53),dusk);
        cloud=mix(cloud,cloud*vec3(.86,.9,.97),smoothstep(.654,.76,n));
        col=mix(col,cloud,a*.88);
        col+=.09*smoothstep(.51,.78,fbm(uv*vec2(.52,3.)));
      }
      col+=vec3(1.,.73,.31)*(.4*exp(-dist*8.)+.35*exp(-dist*17.));
      col=mix(col,vec3(1.,1.,1.),1.-smoothstep(.056,.058,dist));

      if(night>0.){
        vec3 nightSky=mix(vec3(.245,.235,.38),vec3(.028,.059,.168),smoothstep(.0,.45,h));
        vec3 moonDir=normalize(vec3(-.97,.235,-.12));
        float r=distance(d,moonDir);
        nightSky+=vec3(.19,.22,.3)*exp(-r*7.);
        nightSky=mix(nightSky,vec3(.94,.95,.84),1.-smoothstep(.037,.039,r));
        vec2 stars=vec2(atan(d.z,d.x),asin(d.y))*127.;
        float shine=hash(floor(stars));
        float amount=1.-smoothstep(0.,.22,length(fract(stars)-.5));
        nightSky+=amount*step(.933,shine)*smoothstep(.01,.15,h)*(.8+.18*sin(time*3.+shine*759.));
        col=mix(col,nightSky,night);
      }
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  sky.renderOrder = -10
  scene.add(sky)
  const water = new T.Mesh(
    new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      vertexShader,
      uniforms,
      fragmentShader: `
    varying vec3 v;
    uniform float time,dusk,night;
    uniform vec3 sun;
    ${noise}
    void main(){
      vec3 d=normalize(v-cameraPosition);
      float dist=length(v-cameraPosition);
      vec2 p=v.xz;
      float a=fbm(p*vec2(.043,.067)+time*.027);
      float waves=noise(p*vec2(.1,1.)+vec2(time*.55,0.));
      float line=noise(p*vec2(.19,1.9)-vec2(time*.31,time*.5));
      vec3 col=mix(vec3(.018,.466,.641),vec3(.09,.652,.681),clamp(a*1.52+.32-dist/225.,0.,1.));
      col+=.045*smoothstep(.45,.72,waves)+.087*smoothstep(.72,.88,line);
      float glare=exp(-pow(abs(d.x*sun.z-d.z*sun.x)*5.,1.3));
      col=mix(col,vec3(.985,.941,.73),glare*(.14+.85*smoothstep(.49,.72,waves*.42+line*.58)));
      col=mix(col,vec3(.84,.89,.846),smoothstep(115.,900.,dist));
      col=mix(col,col*vec3(1.,.66,.75)+vec3(.2,.035,.04),dusk);
      float moonGlare=exp(-abs(d.x*.12-d.z*.97)*19.);
      col=mix(col,col*vec3(.11,.21,.33)+moonGlare*(.07+.5*smoothstep(.45,.77,line)),night);
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  scene.add(water)
  const mountains = new T.Group()
  scene.add(mountains)
  const rng = random(47)
  for (let layer = 0; layer < 3; layer++) {
    const pts = [],
      colors = []
    let last
    for (let i = 0; i <= 360; i++) {
      const t = (i * Math.PI) / 180
      const r = 690 + layer * 72
      const base = Math.max(0, Math.cos(t - 0.48 + layer * 0.07) * 0.76 + 0.27)
      const height = Math.max(
        -5,
        base *
          base *
          (95 +
            layer * 20 +
            Math.sin(t * 13 + layer * 3) * 34 +
            Math.cos(t * 33 + layer * 15) * 10 +
            18 * rng()) -
          9,
      )
      const row = [
        [r * Math.sin(t), height, -r * Math.cos(t)],
        [(r - 32) * Math.sin(t), height * 0.63 - 8 * rng(), -(r - 32) * Math.cos(t)],
        [(r - 74) * Math.sin(t), -8, -(r - 74) * Math.cos(t)],
      ]
      if (last)
        for (let k = 0; k < 2; k++) {
          pts.push(...last[k], ...row[k], ...row[k + 1], ...last[k], ...row[k + 1], ...last[k + 1])
          for (let j = 0; j < 2; j++) {
            const c = new T.Color(['#bf8f80', '#dba88c', '#f6c6a1'][layer]).multiplyScalar(
              0.86 + rng() * 0.16,
            )
            for (let n = 0; n < 3; n++) colors.push(c.r, c.g, c.b)
          }
        }
      last = row
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    mountains.add(
      new T.Mesh(geom, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, fog: false })),
    )
  }

  const gulls = []
  const wing = new T.BufferGeometry()
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, 0, 0.52, 0.24, 0, 1.28, 0.05, -0.1, 0, 0, 0, 0.52, 0.24, 0, 0.6, 0.09, 0.28],
      3,
    ),
  )
  for (let i = 0; i < 8; i++) {
    const bird = new T.Group(),
      m = new T.MeshBasicMaterial({ color: 0x443c40, side: T.DoubleSide })
    const l = new T.Mesh(wing, m),
      r = l.clone()
    l.scale.x = -1
    bird.add(l, r)
    scene.add(bird)
    gulls.push(bird)
  }
  return (camera, t, dusk, s, night) => {
    uniforms.night.value=night
    for(const layer of mountains.children)layer.material.color.setRGB(1-.958*night,1-.91*night,1-.79*night)
    for(const bird of gulls)bird.visible=night<.45
    uniforms.time.value = t
    uniforms.dusk.value = dusk
    uniforms.sun.value.y = 0.17 - 0.12 * dusk
    uniforms.sun.value.normalize()
    sky.position.copy(camera.position)
    water.position.set(camera.position.x, 0, camera.position.z)
    mountains.position.set(camera.position.x, 0, camera.position.z)
    // Turn the sierra away from the open water on either side of the route.
    mountains.rotation.y = (shore(s,1) - shore(s,-1)) * 1.23
    mountains.scale.y = .62
    gulls.forEach((bird, i) => {
      const u = t * 0.088 + i * 2.6
      bird.position.set(
        -30 - i * 5 + Math.sin(u) * 22,
        33 + Math.sin(t * 0.43 + i) * 3 + i * 0.9,
        -Math.round((s + i * 16) / 260) * 260 - 66 + i * 3 + Math.cos(u) * 22,
      )
      bird.rotation.y = -u
      bird.children.forEach((w, j) => (w.rotation.z = (j ? 1 : -1) * Math.sin(t * 4 + i) * 0.24))
    })
  }
}
