import { useLayoutEffect, useSyncExternalStore, type RefObject } from 'react'

// A phone or tablet without a pointer, where the bar rides the keyboard
export const isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches

// How the note’s frame and its bar move as the keyboard comes and goes,
// near enough as the keyboard does
export const keyboardMotion =
  'duration-250 ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none'

// Zoomed in, the visual viewport is smaller for that alone
const zoomed = (viewport: VisualViewport) => viewport.scale > 1.05

// What brings the keyboard up
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.matches(
      'textarea, input:not([type=button], [type=checkbox], [type=radio], [type=range], [type=submit])'
    ))

// The keyboard’s showing when the visual viewport is well short of the
// tallest it’s been at this width. Safari’s own bars change it by less
let tallest = 0
let width = 0
let showing = false
// The page’s height without the keyboard, for the frame to go back to as the
// keyboard goes. Where the keyboard shrinks the page, the page stays short
// till it’s down
let full = innerHeight
// iOS says the keyboard’s gone only once it’s down, so a field letting go
// of the focus to nothing counts as it going, for the bar to go with it
let going = false
let up = false
const listeners = new Set<() => void>()
// What’s waiting for the keyboard to be down
const waiting = new Set<() => void>()

function update() {
  const next = showing && !going
  if (next === up) return
  up = next
  for (const listener of listeners) listener()
}

function measure() {
  const viewport = window.visualViewport
  if (!isTouch || !viewport || zoomed(viewport)) return
  if (viewport.width !== width) {
    width = viewport.width
    tallest = 0
  }
  tallest = Math.max(tallest, viewport.height)
  showing = tallest - viewport.height > 150
  if (!showing) {
    full = innerHeight
    going = false
    for (const run of waiting) run()
  }
  update()
}
measure()
window.visualViewport?.addEventListener('resize', measure)
addEventListener('focusout', (event) => {
  if (!showing || event.relatedTarget || !typing(event.target)) return
  going = true
  update()
})
addEventListener('focusin', (event) => {
  if (!going || !typing(event.target)) return
  going = false
  update()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useKeyboardUp() {
  return useSyncExternalStore(
    subscribe,
    () => up,
    () => false
  )
}

// Lets go of the focus, which takes the keyboard down
export function hideKeyboard() {
  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur()
}

// Runs once the keyboard’s down, or at once if it is. iOS says so only once
// it’s all the way down, and not at all if another field takes the focus
export function afterKeyboard(run: () => void) {
  if (!showing) return run()
  const done = () => {
    waiting.delete(done)
    clearTimeout(timer)
    run()
  }
  const timer = setTimeout(done, 600)
  waiting.add(done)
}

// The page asks the keyboard to shrink it, through interactive-widget in
// index.html, which iOS does from 27.3. Before that, iOS leaves the page its
// full height as the keyboard opens, and shrinks the visual viewport over it,
// which then slides about as the page scrolls. So the note keeps to a frame
// the size of the visual viewport and scrolls within it, leaving the viewport
// nothing to slide over. Where the page shrinks, the frame comes to the same.
// It’s set here rather than through React, as the viewport reports each step
// it moves
export function useViewportFrame(
  frame: RefObject<HTMLElement | null>,
  scroller: RefObject<HTMLElement | null>
) {
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    const element = frame.current
    if (!viewport || !element) return
    let top = 0
    const follow = () => {
      if (zoomed(viewport)) {
        element.style.height = ''
        element.style.translate = ''
        return
      }
      // iOS 26 can go on reporting the offset the keyboard left once it’s
      // gone, so it’s kept to the room the page has. While the keyboard’s
      // going, the viewport stays where it is till it’s down
      const next = going
        ? top
        : Math.max(
            0,
            Math.min(viewport.offsetTop, window.innerHeight - viewport.height)
          )
      const moved = next - top
      top = next
      // Where iOS slides the viewport down to show the line being written
      // over the keyboard, the note scrolls by as much instead
      if (moved > 0 && scroller.current) scroller.current.scrollTop += moved
      element.style.height = `${going ? full : viewport.height}px`
      element.style.translate = `0 ${top}px`
    }
    // React Aria places a popover by its button each time the viewport
    // moves, which on a phone is before the frame’s height has caught up and
    // brought the bar with it. Once it has, the popover’s placed again
    const settle = (event: TransitionEvent) => {
      if (event.target === element) dispatchEvent(new Event('resize'))
    }
    follow()
    viewport.addEventListener('resize', follow)
    viewport.addEventListener('scroll', follow)
    element.addEventListener('transitionend', settle)
    listeners.add(follow)
    return () => {
      viewport.removeEventListener('resize', follow)
      viewport.removeEventListener('scroll', follow)
      element.removeEventListener('transitionend', settle)
      listeners.delete(follow)
    }
  }, [frame, scroller])
}
