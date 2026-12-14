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

  return { input, press, release, clear, endFrame }
}

export function bindTouchControls(controls) {
  const drive = (event) => event.target.closest?.('[data-drive]')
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
    const action = button.dataset.drive
    const key = action === 'up' ? 'forward' : action === 'down' ? 'back' : action
    // Continue to listen on document if a browser drops capture mid-gesture.
    if (button.hasPointerCapture?.(event.pointerId) === false) {
      try {
        button.setPointerCapture(event.pointerId)
      } catch {
        /* contact already ended */
      }
    }
    controls.press(event.pointerId, key, button)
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
