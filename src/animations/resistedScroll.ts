import { gsap } from 'gsap'

// One unit of progress per timeline. Rates are fractions of that timeline per second.
const sections = [
  { rate: .36, threshold: .60 }, // hands to chooser
  { rate: .68, threshold: 0 },   // selection plays immediately
  { rate: .50, threshold: .60 }, // hero to portfolio
]
const TOUCH_SLOP = 6
const GESTURE_GAP = 160

interface Stage {
  readonly progress: number
  readonly end: number
  readonly selected: boolean
  move(progress: number): void
}

// Gesture tails can outlive a passage, including when Escape restores the chooser.
interface Gesture {
  blockedDirection: number
  lastWheel: number
  touchUntil: number
}

/** Input sets velocity, never a destination. Only the ticker advances the pinned timelines. */
export function observeResistedScroll(stage: Stage, gesture: Gesture) {
  const listeners = new AbortController()
  const { signal } = listeners
  let touch: { id: number; x: number; y: number; owner?: 'stage' | 'browser' } | null = null
  let lastInput = -Infinity
  let lastFrame = 0
  let nativeTouch = false
  let section = 0
  let speed = 0
  let drive = 0
  let automatic = false
  let ticking = false

  function stop() {
    if (ticking) gsap.ticker.remove(tick)
    ticking = automatic = false
    speed = drive = 0
    lastInput = -Infinity
  }

  function start() {
    if (ticking) return
    ticking = true
    lastFrame = performance.now()
    gsap.ticker.add(tick)
  }

  function tick() {
    const now = performance.now()
    const dt = Math.min(.04, (now - lastFrame) / 1000)
    lastFrame = now
    if (dt <= 0 || document.hidden || document.querySelector('dialog[open]')) return

    const { rate, threshold } = sections[section]
    const progress = stage.progress
    if (automatic || !speed || now - lastInput < 55) {
      const target = automatic ? 1 : drive
      speed += (target - speed) * (1 - Math.exp(-dt / .045))
    } else {
      // Brake to rest in at most 140 ms after the last input pulse.
      speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - dt / .14)
    }
    if (!speed) {
      stop()
      return
    }

    const next = gsap.utils.clamp(section, section + 1, progress + speed * rate * dt)
    if (next === section || next === section + 1) {
      // Consume the rest of this swipe or trackpad tail at the boundary.
      gesture.blockedDirection = Math.sign(speed)
      stop()
    } else if (speed > 0 && next >= section + threshold) {
      automatic = true
    }
    stage.move(next)
  }

  function playSelection() {
    stop()
    gesture.blockedDirection = 0
    section = 1
    automatic = true
    start()
  }

  function accepts(event: Event) {
    if (event.defaultPrevented || (window.visualViewport?.scale ?? 1) > 1.01) return false
    return !(event.target instanceof Element &&
      event.target.closest('dialog, input, select, textarea, [contenteditable="true"]'))
  }

  function clearTouch() {
    nativeTouch = false
    gesture.touchUntil = 0
  }

  function advance(event: Event, delta: number) {
    if (!delta || (!event.cancelable && event.type !== 'touchmove')) return false
    const direction = Math.sign(delta)
    const progress = stage.progress
    const end = stage.selected ? 3 : 1
    if (window.scrollY > stage.end) {
      if (!event.cancelable || window.scrollY + delta > stage.end) return false
      // A native upward wheel can reach the hero, but cannot skip through it.
      event.preventDefault()
      stage.move(end)
      return true
    }
    if (direction === gesture.blockedDirection) {
      if (event.cancelable) event.preventDefault()
      return true
    }
    gesture.blockedDirection = 0
    if ((progress === end && delta > 0) || (progress === 0 && delta < 0)) return false
    if (event.cancelable) event.preventDefault()

    // A reversal cancels even the automatic part beyond the threshold.
    // Clear all forward velocity before accepting the first backward sample.
    if (automatic && delta > 0) return true
    if (automatic || drive * delta < 0) stop()
    if (stage.selected && progress === 1 && delta < 0) {
      gesture.blockedDirection = -1
      stage.move(1)
      return true
    }
    section = delta < 0 ? Math.ceil(progress) - 1 : Math.floor(progress)
    const now = performance.now()
    const elapsed = gsap.utils.clamp(8, 55, now - lastInput)
    lastInput = now
    drive = gsap.utils.clamp(-1, 1, delta / elapsed)
    start()
    return true
  }

  window.addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || !accepts(event)) return
    const mode = event.deltaMode
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
    clearTouch()
    const now = performance.now()
    if (now - gesture.lastWheel > GESTURE_GAP) gesture.blockedDirection = 0
    gesture.lastWheel = now
    const unit = mode === WheelEvent.DOM_DELTA_PAGE ? innerHeight
      : mode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(document.body).lineHeight) || 22
      : 1
    advance(event, event.deltaY * unit)
  }, { passive: false, signal })

  window.addEventListener('touchstart', event => {
    clearTouch()
    gesture.blockedDirection = 0
    const finger = event.touches[0]
    touch = event.touches.length === 1 && accepts(event)
      ? { id: finger.identifier, x: finger.clientX, y: finger.clientY }
      : null
    nativeTouch = !!touch && stage.selected && window.scrollY >= stage.end
  }, { passive: true, signal })

  window.addEventListener('touchmove', event => {
    if (touch?.owner === 'browser') return
    const finger = event.touches[0]
    if (!touch || event.touches.length !== 1 || finger.identifier !== touch.id || !accepts(event)) {
      touch = null
      return
    }
    const dx = finger.clientX - touch.x
    const dy = touch.y - finger.clientY
    if (!touch.owner) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < TOUCH_SLOP) return
      if (Math.abs(dx) > Math.abs(dy)) {
        nativeTouch = false
        touch = null
        return
      }
      if (!advance(event, dy)) {
        touch.owner = 'browser'
        return
      }
      touch.owner = 'stage'
    } else {
      advance(event, dy)
    }
    // A new swipe during native inertia can be non-cancelable. Drive from
    // its finger deltas and keep the browser at the virtual playhead.
    nativeTouch = !event.cancelable
    touch.y = finger.clientY
  }, { passive: false, signal })

  // Correcting native momentum at the sticky edge can itself emit scrollend.
  // Wait for actual silence after the finger lifts before releasing the guard.
  function releaseTouch() {
    touch = null
    if (nativeTouch) gesture.touchUntil = performance.now() + GESTURE_GAP
    nativeTouch = false
  }
  window.addEventListener('touchend', releaseTouch, { passive: true, signal })
  window.addEventListener('touchcancel', releaseTouch, { passive: true, signal })
  window.addEventListener('scroll', () => {
    const now = performance.now()
    if (now < gesture.touchUntil) gesture.touchUntil = now + GESTURE_GAP
  }, { passive: true, signal })

  window.addEventListener('keydown', event => {
    if (!accepts(event) || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === ' ' && event.target instanceof Element && event.target.closest('button')) return
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '].includes(event.key)) {
      clearTouch()
      if (!event.repeat) gesture.blockedDirection = 0
      const backward = event.key.endsWith('Up') || (event.key === ' ' && event.shiftKey)
      advance(event, (backward ? -1 : 1) * (event.key.startsWith('Arrow') ? 48 : innerHeight))
    } else if (event.key === 'Home' || event.key === 'End') {
      clearTouch()
      stop()
    }
  }, { signal })

  return {
    get nativeTouch() { return nativeTouch || performance.now() < gesture.touchUntil },
    playSelection,
    stop(keepTail = false) {
      if (!keepTail) clearTouch()
      stop()
    },
    dispose() {
      stop()
      listeners.abort()
    },
  }
}
