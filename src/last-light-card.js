import { lightCode, lines, roadPoints, total } from './last-light.js'

// The WebGL buffer is transient. Take two HUD-free exposures immediately
// after rendering, before changing scenes or disposing the wave.
export function snapshot(source, focus, frame = document.createElement('canvas')) {
  frame.width = 800
  frame.height = 750
  const scale = Math.max(frame.width / source.width, frame.height / source.height)
  const w = frame.width / scale, h = frame.height / scale
  frame.getContext('2d').drawImage(source, (source.width - w) / 2, (source.height - h) * focus,
    w, h, 0, 0, frame.width, frame.height)
  return frame
}

export function paintResult(canvas, run, road, wave, tricks) {
  canvas.width = 1440
  canvas.height = 1000
  const c = canvas.getContext('2d')
  const paper = '#fff1cd', ink = '#092b35', gold = '#ffc442', mint = '#75f7d1'
  function box(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function label(str, x, y, font, color, width) {
    c.font = font
    c.fillStyle = color
    c.fillText(str, x, y, width)
  }
  const bold = size => 'italic 800 ' + size + 'px "Barlow Condensed"'
  box(paper, 0, 0, 1440, 1000)
  box(ink, 24, 24, 1392, 952)
  c.drawImage(road, 24, 24)
  c.save()
  c.beginPath()
  c.moveTo(810, 24)
  c.lineTo(1416, 24)
  c.lineTo(1416, 774)
  c.lineTo(630, 774)
  c.closePath()
  c.clip()
  c.drawImage(wave, 616, 24)
  c.restore()
  const shade = c.createLinearGradient(0, 24, 0, 774)
  shade.addColorStop(0, '#092238bc')
  shade.addColorStop(0.35, '#3e161000')
  shade.addColorStop(0.65, '#092b3500')
  shade.addColorStop(1, '#092b35')
  box(shade, 24, 24, 1392, 750)
  c.save()
  c.transform(1, 0, -0.24, 1, 810, 24)
  box(paper, -8, 0, 16, 750)
  box('#fa5e31', -19, 0, 11, 750)
  c.restore()
  c.save()
  c.translate(67, 156)
  c.rotate(-0.058)
  c.font = '98px "Permanent Marker"'
  c.lineJoin = 'round'
  c.strokeStyle = ink
  c.lineWidth = 16
  c.strokeText('LAST LIGHT', 0, 0)
  c.fillStyle = gold
  c.fillText('LAST LIGHT', 0, 0)
  label('SAN DIEGO   /   ROSARITO', 9, 52, bold(42), paper, 550)
  c.restore()

  c.textAlign = 'right'
  c.save()
  c.shadowColor = ink
  c.shadowBlur = 7
  label('BAJA OR BUST', 1372, 94, '54px "Permanent Marker"', paper, 495)
  label('SET ' + run.seed + '   /   ' + run.course.wave.height.toFixed(1) + ' M SWELL', 1372, 137, bold(34), gold, 440)
  c.restore()
  label('SURF   +' + run.surf, 1372, 691, bold(66), mint, 535)
  const maneuvers = tricks.turns + (tricks.turns === 1 ? ' turn' : ' turns')
  const airs = tricks.airs + (tricks.airs === 1 ? ' air' : ' airs')
  label(maneuvers + '   /   ' + airs + '   /   ' + tricks.barrelTime.toFixed(1) + 's in the barrel',
    1372, 740, '700 30px Barlow', paper, 610)
  c.textAlign = 'left'
  const route = lines[run.line]
  label(route.name.toUpperCase() + '   +' + roadPoints(run), 68, 691, bold(66), gold, 527)
  label(run.hits + '/' + route.gates + ' gates   /   ' + run.centers + ' dead center',
    70, 740, '700 30px Barlow', paper, 523)
  box('#fff1cd57', 66, 780, 1308, 3)
  label(total(run) + ' PTS', 61, 927, bold(153), paper, 640)
  c.textAlign = 'right'
  label('BEAT MY RUN    /    LAST LIGHT    /    ENTER CODE', 1372, 854, bold(34), gold, 612)
  const printed = lightCode(run).toUpperCase().match(/.{1,4}/g).join('-')
  label(printed, 1372, 927, 'bold 59px Menlo, Consolas, monospace', paper, 610)
}
