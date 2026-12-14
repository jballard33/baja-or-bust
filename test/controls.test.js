import test from 'node:test'
import assert from 'node:assert/strict'
import { createControls } from '../src/controls.js'

test('steering and throttle can be held and released independently', () => {
  const c = createControls()
  c.press(1, 'forward')
  c.press(2, 'left')
  c.endFrame()
  assert.ok(c.input.forward && c.input.left)
  c.release(2)
  assert.ok(c.input.forward && !c.input.left)
  c.press(3, 'right')
  c.endFrame()
  c.release(1)
  assert.ok(!c.input.forward && c.input.right)
  c.release(3, true)
  assert.ok(!c.input.right)
})

test('an extra finger or a key holding the same action keeps it engaged', () => {
  const c = createControls()
  c.press(5, 'forward')
  c.press(6, 'forward')
  c.press('ArrowUp', 'forward')
  c.endFrame()
  c.release(6)
  c.release(6, true)
  c.release('ArrowUp')
  assert.ok(c.input.forward)
  c.release(5)
  assert.ok(!c.input.forward)
})

test('a quick tap survives one frame, a cancellation or interruption clears it', () => {
  const c = createControls()
  c.press(1, 'brake')
  c.release(1)
  c.release(1, true)
  assert.ok(c.input.brake)
  c.endFrame()
  assert.ok(!c.input.brake)
  c.press(2, 'right')
  c.release(2, true)
  assert.ok(!c.input.right)
  c.press(3, 'left')
  c.press(4, 'forward')
  c.clear()
  assert.ok(!Object.values(c.input).some(Boolean))
  c.press(4, 'forward')
  c.endFrame()
  assert.ok(c.input.forward)
})

test('a surf slide replaces one thumb even between frames, preserving Snap and key holds', () => {
  const c = createControls()
  const button = () => ({
    classList: {
      add() { this.held = true },
      remove() { this.held = false },
    },
  })
  const drop = button(), climb = button(), snap = button()
  c.press(1, 'back', drop)
  c.press(2, 'brake', snap)
  c.slide(1, 'forward', climb)
  c.slide(2, 'back', drop)
  assert.ok(c.input.forward && c.input.brake && !c.input.back)
  assert.ok(climb.classList.held && snap.classList.held && !drop.classList.held)
  c.endFrame()
  c.press('ArrowUp', 'forward')
  c.slide(1, 'back', drop)
  assert.ok(c.input.back && c.input.forward && c.input.brake)
  c.release('ArrowUp')
  c.release(1, true)
  c.slide(1, 'forward', climb)
  c.endFrame()
  assert.ok(c.input.brake && !c.input.forward && !c.input.back)
  c.clear()
  c.slide(1, 'back', drop)
  assert.ok(!Object.values(c.input).some(Boolean))
})
