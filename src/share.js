import { stops } from './route.js'
import { stamps } from './passport.js'
import { duration } from './trip.js'
import { realKm, approach } from './geography.js'
import { level, rankTitle } from './career.js'
import { lightCode, total } from './last-light.js'

export function downloadPng(canvas, slug) {
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = 'baja-or-bust-' + slug + '.png'
  link.click()
}

export function postcard(canvas, p) {
  const out = document.createElement('canvas')
  out.width = 1440
  out.height = 1000
  const c = out.getContext('2d')
  c.fillStyle = '#fff0d4'
  c.fillRect(0, 0, 1440, 1000)
  const scale = Math.max(1392 / canvas.width, 800 / canvas.height)
  const w = 1392 / scale,
    h = 800 / scale
  c.drawImage(canvas, (canvas.width - w) / 2, (canvas.height - h) * 0.61, w, h, 24, 24, 1392, 800)
  c.save()
  c.font = '88px "Permanent Marker"'
  c.translate(72, 152)
  c.rotate(-0.055)
  c.strokeStyle = '#102d33'
  c.lineJoin = 'round'
  c.lineWidth = 16
  c.strokeText('BAJA OR BUST', 0, 0)
  c.fillStyle = '#fff2cf'
  c.fillText('BAJA ', 0, 0)
  const w1 = c.measureText('BAJA ').width
  c.fillStyle = '#ffc238'
  c.fillText('OR BUST', w1, 0)
  c.restore()
  c.fillStyle = '#133139'
  c.font = 'italic 800 68px "Barlow Condensed"'
  const locationStamp = stamps.find(st => Math.abs(st.s - p.s) <= 11 && p.stamps?.includes(st.id))
  const region = locationStamp?.name || (p.s < 0 ? approach.findLast(a=>a.s<=p.s)?.name : 'Baja California')
  const title = p.date
    ? 'PUNTA BAJA SPRINT'
    : p.finished
      ? 'CABO SAN LUCAS'
      : (p.atStop ? stops[p.stop].name : region).toUpperCase()
  c.fillText(title, 48, 905, 950)
  c.font = '700 28px Barlow'
  const cowNote = p.cowsDodged ? `   /   ${p.cowsDodged} night cow${p.cowsDodged === 1 ? '' : 's'} dodged` : ''
  c.fillText(
    p.date
      ? `Daily run   /   ${p.date}   /   ${p.hits} of 9 gates`
      : `Day ${p.day}   /   ${realKm(p.s)} km Baja   /   ${p.career ? rankTitle(p) : 'Overlander'}${cowNote}`,
    49,
    954,
    980,
  )
  c.textAlign = 'right'
  c.fillStyle = '#d35024'
  c.font = '800 italic 82px "Barlow Condensed"'
  c.fillText(p.date ? duration(p.elapsed + p.penalty) : p.score + ' PTS', 1389, 934)
  const slug = locationStamp?.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll(' ', '-')
  downloadPng(out, p.date || slug || 'day-' + p.day)
}
export function tripShareText(p) {
  const place = p.finished ? 'Cabo San Lucas' : p.atStop ? stops[p.stop].name :
    p.s < 0 ? approach.findLast(a=>a.s<=p.s)?.name : 'En route to ' + stops[p.stop].name
  const rank = p.career ? `${rankTitle(p)} (Lv ${level(p)})` : 'Overlander'
  const km = realKm(p.s)
  const dishes = p.career?.dishes || []
  const bestDish = dishes.length ? `${dishes.at(-1)} (${p.career.bestDish}%)` : `${p.career?.bestDish || 0}% skillet`
  const parts = [
    `🚐 BAJA OR BUST · ${place}`,
    `🏆 ${p.score} PTS · ${rank}`,
    `🛣️ ${km.toLocaleString()} km · Day ${p.day} · 🌊 ${p.surfTurns || 0} surf turns`,
    `🌮 ${bestDish}` + (p.career?.bestCrawl ? ` · 🪨 4×4 ${p.career.bestCrawl} pts` : ''),
  ]
  if (p.cowsDodged || p.cowsHit) {
    parts.push(
      `🌙 Mex-1 Night: 🐄 ${p.cowsDodged || 0} dodged` + (p.cowsHit ? `, ${p.cowsHit} bumper hit!` : ' — clean sweep!'),
    )
  }
  if (p.stamps?.length) parts.push(`📍 ${p.stamps.length} road stamps · Best streak ${p.longestChain}`)
  if (typeof location !== 'undefined' && isPublic(location)) parts.push(location.origin + location.pathname)
  return parts.join('\n')
}
const isPublic = url => /^https?:$/.test(url.protocol) && !['localhost','127.0.0.1','[::1]'].includes(url.hostname)

export function lightInvite(run, page = location) {
  const code = lightCode(run)
  const title = 'Baja or Bust · Last Light at Rosarito'
  const text = 'Can you beat my ' + total(run) + ' pts in Last Light at Rosarito?'
  if (isPublic(page)) return { title, text, url: page.origin + page.pathname + '?ll=' + code }
  return { title, text: text + '\nBaja or Bust → Last Light → Enter code ' + code }
}

// Called only from the result buttons. Dismissing the share sheet is final.
export async function sendLight(invite, share, device = navigator) {
  if (share && device.share) {
    try {
      await device.share(invite)
      return 'shared'
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await device.clipboard.writeText(invite.url || invite.text)
    return 'copied'
  } catch {
    return 'manual'
  }
}

export function challengeText(p, best, ghost, name = '') {
  const score = p.finished ? Math.round((p.elapsed + p.penalty) * 100) : best
  const url = new URL(location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('sprint', p.date)
  if (score) url.searchParams.set('beat', score)
  if (score && ghost) url.searchParams.set('ghost', ghost)
  if (name && name !== 'You') url.searchParams.set('name', name)
  const headline = score
    ? 'Race my ghost (' + duration(score / 100) + ') to Punta Baja in Baja or Bust!'
    : 'Race me to Punta Baja in Baja or Bust!'
  return (
    headline +
    ' ' +
    (!isPublic(url)
      ? 'Paste in Daily run → Enter friend’s challenge: ' + url.search.slice(1)
      : url.href)
  )
}
