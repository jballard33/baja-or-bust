import * as T from 'three'
import { random } from './route.js'

const { sin, cos, pow, PI, max, min } = Math
const sat = (v) => max(0, min(1, v))
const smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x))
const width = 5.25

// Seamless, band-limited noise for the wind, cloud cover and foam filaments.
function noiseMap(rng) {
  const n = 256,
    values = new Float32Array(n * n)
  for (let k = 4; k <= n; k *= 2) {
    const grid = Float32Array.from({ length: k * k }, () => rng())
    const sample = (x, y) => grid[(y % k) * k + (x % k)]
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = (i * k) / n,
          y = (j * k) / n,
          a = x | 0,
          b = y | 0
        const u = smooth(x - a),
          v = smooth(y - b)
        const row = (t) => sample(a, t) * (1 - u) + sample(a + 1, t) * u
        values[j * n + i] += (row(b) * (1 - v) + row(b + 1) * v) * 0.367 * pow(4 / k, 0.65)
      }
  }
  const tex = new T.DataTexture(
    Uint8Array.from(values, (v) => min(255, v * 255)),
    n,
    n,
    T.RedFormat,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

const noise = `
  uniform sampler2D seaNoise;
  uniform float clock;
  float grain(vec2 p){return texture2D(seaNoise,p).r;}
  vec3 sunDir=normalize(vec3(1.,.162,-.405));
`

function horizon(scene, uniforms, rng) {
  const sky = new T.Mesh(
    new T.SphereGeometry(350, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 world;
      void main(){
        world=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec3 world;
      ${noise}
      uniform float sunset;
      void main(){
        vec3 d=normalize(world-cameraPosition);
        float h=max(0.,d.y);
        vec3 sky=mix(vec3(1.,.765,.516),vec3(.36,.765,.86),smoothstep(.0,.235,h));
        sky=mix(sky,vec3(.036,.41,.66),smoothstep(.15,.55,h));
        vec2 uv=d.xz/(h+.042)*vec2(.11,.21)+clock*.0014;
        float n=grain(uv)*.75+.25*grain(uv*2.7);
        float clouds=smoothstep(.445,.54,n)*smoothstep(.013,.065,h);
        sky=mix(sky,mix(vec3(1.,.94,.8),vec3(.97,.76,.64),smoothstep(.52,.65,n)),clouds*.88);
        if(sunset>=0.){
          vec3 dusk=mix(vec3(1.,.66,.28),vec3(.97,.34,.28),smoothstep(.0,.22,h));
          dusk=mix(dusk,vec3(.22,.14,.4),smoothstep(.18,.49,h));
          sky=mix(dusk,vec3(1.,.76,.52),clouds*.63);
          float lastSun=distance(d,normalize(vec3(.84,.17-.16*sunset,-.76)));
          sky+=vec3(.7,.38,.1)*exp(-lastSun*6.);
          sky=mix(sky,vec3(1.,1.,.8),1.-smoothstep(.068,.071,lastSun));
        }else{
          float glow=distance(d,sunDir);
          sky+=vec3(.72,.46,.13)*exp(-glow*5.4)+vec3(.43,.36,.27)*exp(-glow*17.);
          sky=mix(sky,vec3(1.,1.,.93),1.-smoothstep(.047,.049,glow));
        }
        gl_FragColor=vec4(sky,1.);
      }`,
    }),
  )
  sky.renderOrder = -5
  scene.add(sky)
  scene.fog = new T.FogExp2(0xffd3aa, 0.007)
  scene.add(new T.HemisphereLight(0xfff6eb, 0x71d0ca, 1.65))
  const light = new T.DirectionalLight(0xffdbad, 2.5)
  light.position.set(6, 7, 4)
  scene.add(light)
  const rim = new T.DirectionalLight(0xffdfbc, 1.11)
  rim.position.set(-3, 4, -4)
  scene.add(rim)
  // Headlands, the beach shelf, and palms silhouetted along the point.
  const positions = [],
    colors = []
  const tri = (a, b, c, color, brightness = 1) => {
    const tint = new T.Color(color).multiplyScalar(brightness)
    positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b)
  }
  for (let level = 0; level < 3; level++) {
    let last
    for (let i = 0; i <= 72; i++) {
      const x = 61 + level * 37 + 4 * sin(i * 0.21) + 1.4 * rng()
      const z = 86 - i * 2.2 - level * 17
      const h =
        (level * 5 + 4 + 3 * sin(i * 0.27) + 1.9 * sin(i * 0.65) + rng() * 1.4) * smooth((64 - i) / 28)
      const edge = [
        [x + 13, h + level * 2, z],
        [x, h, z],
        [x - 1 - rng() * 3, 0.44, z],
        [x - 5 - rng() * 2, -0.1, z],
        [x - 8, -1.2, z],
      ]
      if (last)
        for (let j = 0; j < 4; j++) {
          const c = [0xb56a44, 0xa1533b, 0xffce89, 0xfff6d5][j]
          tri(last[j], edge[j], last[j + 1], c, 0.73 + 0.31 * rng())
          tri(edge[j], edge[j + 1], last[j + 1], c, 0.78 + 0.31 * rng())
        }
      last = edge
      if (level || i > 52 || rng() > 0.44) continue
      const H = 3 + rng() * 3.6,
        lean = rng() - 0.8
      const head = [x + lean, h + H, z]
      tri([x - 0.13, h, z - 0.16], [x + 0.13, h, z + 0.16], head, 0x502e26)
      tri(head, [x, h, z + 0.13], [head[0], head[1], z + 0.16], 0x502e26)
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4,
          r = 1.6 + rng() * 0.81,
          dx = cos(a) * r,
          dz = sin(a) * r
        const mid = [head[0] + dx * 0.5, head[1] + rng() * 0.94, z + dz * 0.5]
        const end = [head[0] + dx, head[1] + rng() * 1.36 - 1.1, z + dz]
        tri(head, mid, end, 0x294937)
        tri(head, mid, [head[0] + dx * 0.63, mid[1] - 0.48, z + dz * 0.63], 0x465735)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const land = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  scene.add(land)
  const birds = []
  for (let i = 0; i < 6; i++) {
    const group = new T.Group()
    for (const s of [-1, 1]) {
      const wing = new T.BufferGeometry()
      wing.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          [0, 0, 0, 0.13, 0.18, s * 0.75, 0, -0.04, s * 1.24, -0.24, 0.13, s * 0.68],
          3,
        ),
      )
      wing.setIndex([0, 1, 3, 1, 2, 3])
      group.add(new T.Mesh(wing, new T.MeshBasicMaterial({ color: 0x413530, side: T.DoubleSide })))
    }
    scene.add(group)
    birds.push(group)
  }
  return (time, dist) => {
    land.position.z = -dist * 0.017
    birds.forEach((b, i) => {
      b.position.set(
        24 + i * 2 + sin(i * 3.1) * 5,
        6.4 + i * 0.57 + sin(time * 0.71 + i) * 0.71,
        -14 - i * 1.9 + sin(time * 0.109) * 12,
      )
      b.rotation.y = 0.56 + sin(time * 0.3 + i * 0.2) * 0.52
      b.children.forEach(
        (wing, j) => (wing.rotation.x = (j * 2 - 1) * (0.17 * sin(time * 4.23 + i) + 0.14)),
      )
    })
  }
}

const waterVertex = `
  uniform float baseH, clock, travel, peel, wind;
  varying vec3 world, waveNormal;
  varying float crest, breaker, sheet, along;
  void main(){
    float x=position.x;
    float sampleX=x+travel*.38;
    float t=min(1.,position.y);
    float q=max(0.,t);
    float l=max(0.,position.y-1.)*4.;
    float h=baseH*(1.+.057*sin(.74*sampleX+clock)+.041*sin(1.56*sampleX-.63*clock));
    h*=1.-smoothstep(4.,25.,x)*.95;
    float br=1.-smoothstep(peel-2.15,peel+2.15,x);
    float curl=.103+.81*br;
    float z=(1.-t)*5.25+h*curl*pow(q,9.);
    float y=h*q*q;
    float dx=baseH*(.042*sin(.74*sampleX+clock+1.571)+.064*sin(1.56*sampleX-.63*clock+1.571));
    waveNormal=normalize(vec3(-dx*q*q,1.,2.*h*q/max(.32,5.25-9.*h*curl*pow(q,8.))));
    float a=x+travel;
    float rough=sin(3.9*a+z*6.+clock*3.1)*.013+sin(2.35*a-z*5.+clock*2.)*.018;
    y+=rough*(.59+wind*.045)+.01*sin(a*7.+clock+z*13.);
    y+=q*q*q*(.028*sin(8.*a)+.036*sin(5.1*a+clock*3.));
    if(l>0.){
      z+=h*(.033+br*.38)*(sin(l*1.65)+.17*l);
      y-=h*(.057+br*1.04)*l*l;
      z+=br*l*(.113*sin(8.2*a+clock*2.4)+.056*cos(20.*a-clock*6.8));
      y+=br*l*(.062*sin(15.*a+clock*4.)+.074*sin(a*8.+clock));
    }
    if(t<0.) y+=smoothstep(0.,2.,-t)*(.26*sin(z*.41+clock*1.6)+.18*sin(x*.3+z*.64+clock));
    world=vec3(x,y,z);
    crest=q;breaker=br;sheet=l;along=a;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`

const waterFragment = `
  ${noise}
  uniform float travel,air,peel,wake[12],riding;
  uniform vec3 contact;
  varying vec3 world, waveNormal;
  varying float crest, breaker, sheet, along;
  void main(){
    vec3 view=normalize(cameraPosition-world);
    vec3 normal=normalize(mix(waveNormal,normalize(cross(dFdx(world),dFdy(world))),smoothstep(.76,1.,crest)));
    if(dot(view,normal)<0.)normal=-normal;
    vec2 p=vec2(along,world.z-1.16*clock+sheet*2.3);
    float band=grain(p*vec2(.037,.31));
    float ripple=grain(p*vec2(.153,1.34)+vec2(0.,clock*.25));
    float n=grain(p*vec2(.41,.85)+band*.13);
    float fine=grain(p*vec2(.83,2.73)+n*.17);
    normal=normalize(normal+vec3(band-.43,ripple-.44,fine-.45)*.53);
    float f=pow(1.-max(0.,dot(view,normal)),3.);
    vec3 refl=reflect(-view,normal);
    float flash=pow(max(0.,dot(refl,sunDir)),35.);
    float shade=smoothstep(.01,.89,crest+.29*(band-.46));
    vec3 water=mix(vec3(.023,.362,.505),vec3(.014,.628,.591),shade);
    water=mix(water,vec3(.024,.724,.656),smoothstep(.54,1.,crest));
    water*=1.-.59*breaker*smoothstep(.17,.72,crest)*(1.-smoothstep(.77,.95,crest));
    water+=vec3(.028,.128,.119)*(ripple+band-.72);
    water+=vec3(.054,.212,.177)*smoothstep(.55,.76,band+fine*.17)*crest;
    vec3 sky=mix(vec3(.92,.81,.576),vec3(.22,.758,.883),smoothstep(.015,.45,refl.y));
    water=mix(water,sky,clamp(f*.72+.11*normal.y,0.,.98));
    water+=vec3(1.,.87,.47)*flash*(.23+smoothstep(.44,.66,fine));
    water+=vec3(.54,.74,.72)*smoothstep(.665,.765,ripple*.47+fine*.64)*(.26+.5*f);
    vec2 offset=world.xz-contact.xz;
    float shadow=exp(-dot(offset*vec2(1.53,4.6),offset*vec2(1.53,4.6)));
    water*=1.-shadow*.58*(1.-air);
    // Cascading white water, thin torn edges and a translucent turquoise rim.
    float froth=n*.56+fine*.36+band*.16;
    float lace=1.-smoothstep(.008,.032,abs(froth-.428));
    float foam=smoothstep(.907,.994,crest+.18*(froth-.41)+breaker*.048);
    foam=max(foam,smoothstep(.67,.94,breaker+(froth-.51)*.52-.29*crest));
    foam=max(foam,smoothstep(.30,.93,breaker)*lace*.63);
    foam=max(foam,smoothstep(.26,.68,breaker)*smoothstep(.18,.64,sheet+froth*.32));
    foam*=.42+.58*smoothstep(.27,.55,froth);
    float beach=1.-smoothstep(-1.6,.76,world.x-peel+(froth-.44)*1.8);
    foam=max(foam,beach*smoothstep(.18,.48,froth)*.93);
    float d=clamp((-world.x-.42)*2.6,0.,10.99);
    int j=int(d);
    float trail=mix(wake[j],wake[j+1],fract(d));
    float offsetZ=abs(world.z-trail+(n-.41)*.31);
    float wakeLine=exp(-abs(offsetZ-.13-.023*d)*7.)+.43*exp(-offsetZ*2.);
    foam=max(foam,clamp(wakeLine*smoothstep(.18,.47,froth),0.,1.)*smoothstep(.0,.6,d)*(1.-d/11.)*riding);
    vec3 white=mix(vec3(.412,.767,.82),vec3(1.,1.,.956),smoothstep(.25,.63,n+.16*fine));
    water=mix(water,white,foam);
    water=mix(water,vec3(.86,.836,.744),smoothstep(25.,146.,distance(cameraPosition,world)));
    gl_FragColor=vec4(water,1.);
  }`

function face(scene, uniforms) {
  const g = new T.PlaneGeometry(2, 2, 230, 122)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i)
    const v = pos.getY(i)
    // Dense quads around the rider, stretching out to the horizon.
    const x = u * (11 + (u > 0 ? 190 : 31) * u * u * u * u)
    const t = v < -0.6 ? -0.11 - 140 * pow(-v - 0.6, 3) : -0.11 + (v + 0.6) * 0.85
    pos.setXYZ(i, x, t, 0)
  }
  const wave = new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms,
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
    }),
  )
  wave.frustumCulled = false
  scene.add(wave)
}

function spray(scene, rng) {
  const count = 1350
  const drops = new T.BufferGeometry()
  const coords = new T.BufferAttribute(new Float32Array(3 * count), 3)
  const attrs = new T.BufferAttribute(new Float32Array(2 * count), 2)
  drops.setAttribute('position', coords)
  drops.setAttribute('spray', attrs)
  const cloud = new T.Points(
    drops,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec2 spray;
      varying float alpha;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        alpha=spray.y;
        gl_PointSize=clamp(spray.x*610./-p.z,1.,78.);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `varying float alpha;
      void main(){
        float r=length(gl_PointCoord-.5);
        if(r>.5)discard;
        gl_FragColor=vec4(.913,.99,1.,alpha*(1.-smoothstep(.16,.5,r)));
      }`,
    }),
  )
  cloud.frustumCulled = false
  scene.add(cloud)
  const seeds = Array.from({ length: count }, () => [rng(), rng(), rng(), rng()])
  const wake = []
  return (dt, pose, contact, section, peel) => {
    const { time, speed, distance, lean, splash, stood, heightGain } = pose
    if (!wake.length || distance - wake[0].d > 0.062) {
      wake.unshift({ d: distance, z: contact.z, y: contact.y, lean })
      if (wake.length > 125) wake.pop()
    }
    for (let i = 0; i < count; i++) {
      const [a, b, c, d] = seeds[i]
      let x, y, z, size, opacity
      if (i < 850) {
        const t = (time * (1.45 + b * 0.63) + c) % 1
        x = -8 + a * 14 - 0.74 * t
        const { br, h, curl } = section(x)
        const foam = br > 0.5 && d < 0.43
        y = foam
          ? 0.06 + (0.43 + b * 0.72) * sin(t * PI)
          : h + 0.033 + (b * 0.45 + 0.35 * br) * sin(t * PI) - t * t * 0.28
        z = h * curl + (foam ? 0.64 + b * 1.45 : 0.03 + t * (d - 0.67) * 1.74)
        size = foam ? 0.12 + 0.79 * d : 0.013 + 0.086 * d
        opacity = (0.12 + 0.82 * br) * sin(t * PI)
      } else {
        const t = (time * (2.28 + c * 0.24) + d) % 1
        const spray = 1.24 * Math.abs(lean) + splash * 2.66
        const trail = wake[Math.min(wake.length - 1, Math.floor(a * a * wake.length))]
        if (i < 1120) {
          x = -0.61 + trail.d - distance
          y = trail.y + 0.045 + b * 0.08
          z = trail.z + (c - 0.5) * (0.41 + 0.26 * (distance - trail.d))
          size = 0.013 + d * 0.06
          opacity = (1 - a * 0.94) * stood * max(0, 1 - heightGain * 2)
        } else {
          x = -0.52 - 0.54 * b - (0.95 + speed * 0.227) * t + splash * (c - 0.5) * 2
          y = contact.y + 0.09 + (spray + 0.23) * a * 0.82 * sin(t * PI)
          z = contact.z + (c - 0.5) * (0.43 + t * (1.06 + spray)) + lean * t * 0.45
          size = 0.011 + b * 0.055 + splash * 0.063
          opacity = (1 - t) * min(1, speed * 0.43 + splash) * max(0, 1 - heightGain * 2)
        }
      }
      coords.setXYZ(i, x, y, z)
      attrs.setXY(i, size, opacity)
    }
    coords.needsUpdate = attrs.needsUpdate = true
  }
}

export function ocean(scene, conditions) {
  const rng = random(1321 + conditions.spot.length)
  const contact = new T.Vector3(),
    wake = new Float32Array(12)
  let lastTrail = 0
  const uniforms = {
    sunset: { value: -1 },
    baseH: { value: 1 },
    clock: { value: 0 },
    travel: { value: 0 },
    wind: { value: conditions.wind },
    peel: { value: 0 },
    contact: { value: contact },
    air: { value: 0 },
    seaNoise: { value: noiseMap(rng) },
    wake: { value: wake },
    riding: { value: 0 },
  }
  const backdrop = horizon(scene, uniforms, rng)
  face(scene, uniforms)
  const particles = spray(scene, rng)
  return {
    animate(dt, pose) {
      const { time, distance, line, tube, heightGain } = pose
      const baseH =
        (1.33 + conditions.height * 0.752) * (1 + 0.077 * sin((time * PI * 2) / conditions.period))
      const peel = -2.49 + 1.26 * tube + 0.18 * sin(time * 1.06)
      uniforms.baseH.value = baseH
      uniforms.clock.value = time
      uniforms.sunset.value = pose.sunset
      uniforms.travel.value = distance
      uniforms.peel.value = peel
      uniforms.air.value = heightGain
      function section(x) {
        const u = x + distance * 0.38
        const h = baseH * (1 + 0.057 * sin(0.74 * u + time) + 0.041 * sin(1.56 * u - 0.63 * time))
        const br = 1 - smooth((x - peel + 2.15) / 4.3)
        return { h, br, curl: 0.103 + 0.81 * br }
      }
      const { h, curl } = section(0)
      const q = 0.21 + 0.675 * line
      const z = width * (1 - q) + h * curl * pow(q, 9)
      const y = h * q * q
      const slope = Math.atan2(2 * h * q, max(2.34, width - 9 * h * curl * pow(q, 8)))
      contact.set(0, y, z)
      if (!distance) wake.fill(z)
      if (distance - lastTrail > 0.384) {
        wake.copyWithin(1, 0)
        lastTrail = distance
      }
      wake[0] = z
      uniforms.riding.value = pose.stood * (1 - heightGain)
      particles(dt, pose, contact, section, peel)
      backdrop(time, distance)
      return { y, z, slope }
    },
  }
}
