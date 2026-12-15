import { batchLimit, gameOrigin, milestones } from './milestones.js'

// A load can contribute at most once to each count. Keep the set in memory,
// including when the tab is hidden and resumed. Never persist a visit ID.
export function createActivity(browser, optedOut = false) {
  const { location, navigator, document } = browser
  const available =
    location.origin === gameOrigin && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1'
  const seen = new Set()
  const pending = []
  let timer,
    roadSeconds = 0,
    lastRig
  let lastGate = 0

  function flush() {
    browser.clearTimeout(timer)
    timer = undefined
    while (pending.length) {
      const body = JSON.stringify(pending.splice(0, batchLimit))
      // Best effort. Never block driving or retry an ambiguous write.
      try {
        browser
          .fetch('/api/gameplay', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            redirect: 'error',
            body,
            keepalive: true,
          })
          .catch(() => {})
      } catch {
        // Network APIs may be disabled by the browser.
      }
    }
  }

  function mark(event) {
    if (
      !available ||
      optedOut ||
      typeof event !== 'string' ||
      seen.has(event) ||
      !Object.hasOwn(milestones, event)
    )
      return
    seen.add(event)
    pending.push(event)
    timer ??= browser.setTimeout(flush, 5000)
  }

  function play(event) {
    mark('played')
    mark(event)
  }

  if (available) {
    browser.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flush()
    })
  }
  return {
    available,
    get enabled() {
      return available && !optedOut
    },
    setEnabled(value) {
      optedOut = !value
      if (optedOut) {
        for (const event of pending) seen.delete(event)
        pending.length = 0
        lastRig = undefined
        lastGate = roadSeconds = 0
        browser.clearTimeout(timer)
        timer = undefined
      } else mark('ready')
    },
    mark,
    play,
    driving(dt, rig, night) {
      if (!available || optedOut) return
      if (lastRig !== rig) {
        lastRig = rig
        play('road')
        mark('rig_' + rig)
      }
      if (night) mark('night')
      const before = roadSeconds
      roadSeconds += dt
      if (before < 60 && roadSeconds >= 60) mark('drive_60')
      if (before < 300 && roadSeconds >= 300) mark('drive_300')
    },
    crawling(distance, gate, training, rig) {
      if (distance < 0.25 || !available || optedOut) return
      if (training) return play('guide_crawl')
      if (!seen.has('rig_' + rig)) mark('rig_' + rig)
      if (!seen.has('crawl_start')) play('crawl_start')
      if (gate <= lastGate) return
      lastGate = gate
      if (gate >= 1) mark('crawl_first')
      if (gate >= 5) mark('crawl_half')
    },
    shared(mode) {
      mark('share')
      mark('share_' + mode)
    },
  }
}
