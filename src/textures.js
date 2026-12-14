import * as T from 'three'
import { random } from './route.js'

export function paint(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function trackTexture(gravel = false) {
  const rng = random(gravel ? 297 : 487)
  const tex = paint(1024, 1024, (c, w, h) => {
    const img = c.createImageData(w, h)
    const noise = [8, 16, 64, 256].map((n) => {
      const table = Float32Array.from({ length: n * n }, () => rng() - 0.5)
      return (x, y) => {
        const u = (x * n) / w,
          v = (y * n) / h,
          i = u | 0,
          j = v | 0
        const at = (p, q) => table[(p % n) + n * (q % n)]
        return (
          (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) +
          (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j)
        )
      }
    })
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = 4 * (x + w * y)
        const n =
          noise[0](x, y) * 28 +
          noise[1](x, y) * 15 +
          noise[2](x, y) * 16 +
          noise[3](x, y) * 30 +
          (rng() - 0.5) * 52
        const edge = Math.abs(x - 512) / 512
        const tracks = Math.pow(Math.abs(Math.sin((x / 512) * Math.PI * 2)), 5)
        const dust = gravel ? 0 : Math.pow(edge, 12) * 0.64
        let v = n + (gravel ? 206 : 97) - tracks * 11 + dust * 111
        img.data[p] = v
        img.data[p + 1] = v * (gravel ? 0.75 : 1 - dust * 0.3)
        img.data[p + 2] = v * (gravel ? 0.52 : 0.99 - dust * 0.54)
        img.data[p + 3] = 255
      }
    c.putImageData(img, 0, 0)
    if (!gravel) {
      function stripe(x, width, col) {
        c.fillStyle = col
        c.fillRect(x - width / 2, 0, width, h)
        for (let i = 0; i < 3900; i++) {
          c.fillStyle = 'rgba(95,64,51,' + rng() * 0.36 + ')'
          c.fillRect(x + (rng() - 0.5) * width, rng() * h, rng() * 1.8, rng() * 4)
        }
      }
      for (const sign of [-1, 1]) {
        stripe(512 + sign * 11, 12, '#ffb431')
        stripe(512 + sign * 449, 12, '#fff3d5')
      }
      for (let i = 0; i < 23; i++) {
        let x = rng() * w,
          y = rng() * h
        c.strokeStyle = 'rgba(56,40,40,.35)'
        c.lineWidth = 1 + rng() * 1.6
        c.beginPath()
        c.moveTo(x, y)
        for (let j = 0; j < 14; j++) {
          x += rng() * 14 - 10
          y += rng() * 12
          c.lineTo(x, y)
        }
        c.stroke()
      }
    }
    for (let i = 0; i < 3600; i++) {
      const x = rng() * w
      c.fillStyle = rng() > 0.45 ? '#50352b39' : '#ffedc744'
      if (gravel || Math.abs(x - 512) > 470 + rng() * 25)
        c.fillRect(x, rng() * h, 1 + rng() * 6, 1 + rng() * 4)
    }
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

export function softDisc() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'white')
    g.addColorStop(0.46, '#ffffffc0')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
