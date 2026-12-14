// A finger or a physical key owns its press until that same source releases.
// Quick taps still reach one simulation step even between animation frames.
export function createControls() {
  const input = { left: false, right: false, forward: false, back: false, brake: false }
  const held = new Map()
  const fresh = new Set()
  const pending = new Set()

  function press(id, key, button) {
    if (held.has(id)) return
    held.set(id, { key, button })
    button?.classList.add('held')
    input[key] = true
    fresh.add(key)
    pending.delete(key)
  }

  function release(id, cancelled = false) {
    const source = held.get(id)
    if (!source) return
    held.delete(id)
    const { key, button } = source
    const remaining = [...held.values()]
    if (button && !remaining.some((other) => other.button === button)) button.classList.remove('held')
    if (remaining.some((other) => other.key === key)) return
    if (!cancelled && fresh.has(key)) pending.add(key)
    else input[key] = false
  }

  // A slide replaces this finger's direction immediately, even if it started
  // between frames. Never revive a cleared contact or move a second finger.
  function slide(id, key, button) {
    const source = held.get(id)
    if (!source?.button || source.button === button) return
    if (source.key !== 'back' && source.key !== 'forward') return
    release(id, true)
    press(id, key, button)
  }

  function endFrame() {
    for (const key of pending) input[key] = false
    pending.clear()
    fresh.clear()
  }

  function clear() {
    for (const { button } of held.values()) button?.classList.remove('held')
    held.clear()
    endFrame()
    for (const key in input) input[key] = false
  }

  return { input, press, release, slide, clear, endFrame }
}

export function bindTouchControls(controls) {
  const drive = (event) => event.target.closest?.('[data-drive]')
  const keyFor = ({ dataset: { drive } }) => drive === 'up' ? 'forward' : drive === 'down' ? 'back' : drive
  const prevent = (event) => {
    if (event.cancelable) event.preventDefault()
  }
  // WebKit can open a selection loupe or system callout on a long press.
  // Keep ordinary clicks, scrolling and the share dialog outside this area.
  for (const name of ['contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(
      name,
      (event) => {
        if (event.target.closest?.('#touch, .field-controls, [data-drive], #view')) prevent(event)
      },
      { capture: true },
    )
  }
  document.addEventListener(
    'touchstart',
    (event) => {
      if (drive(event)) prevent(event)
    },
    { passive: false, capture: true },
  )

  document.addEventListener('pointerdown', (event) => {
    const button = drive(event)
    if (!button || button.disabled || event.button !== 0) return
    prevent(event)
    // Continue to listen on document if a browser drops capture mid-gesture.
    if (button.hasPointerCapture?.(event.pointerId) === false) {
      try {
        button.setPointerCapture(event.pointerId)
      } catch {
        /* contact already ended */
      }
    }
    controls.press(event.pointerId, keyFor(button), button)
  })
  // Pointer capture stays with the starting button. Only the surf pair
  // opts into sliding, so a drifting gas or Snap thumb keeps its action.
  const carve = '[data-carve] :is([data-drive=down], [data-drive=up])'
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch' || !event.target.closest?.(carve)) return
    const over = document.elementFromPoint(event.clientX, event.clientY)?.closest(carve)
    if (over && !over.disabled) controls.slide(event.pointerId, keyFor(over), over)
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    document.addEventListener(
      name,
      (event) => controls.release(event.pointerId, name !== 'pointerup'),
      true,
    )
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) controls.clear()
  })
  window.addEventListener('pagehide', controls.clear)
}
