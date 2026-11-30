import { useSyncExternalStore } from 'react'

// How far the on-screen keyboard reaches up the window. iOS keeps the page’s
// own height as it is and shrinks the visual viewport instead
function inset() {
  const viewport = window.visualViewport
  if (!viewport) return 0
  return Math.max(
    0,
    Math.round(window.innerHeight - viewport.height - viewport.offsetTop)
  )
}

function subscribe(listener: () => void) {
  const viewport = window.visualViewport
  viewport?.addEventListener('resize', listener)
  viewport?.addEventListener('scroll', listener)
  return () => {
    viewport?.removeEventListener('resize', listener)
    viewport?.removeEventListener('scroll', listener)
  }
}

export function useKeyboardInset() {
  return useSyncExternalStore(subscribe, inset, () => 0)
}

// A phone or tablet without a pointer, where the bar rides the keyboard
export const isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches
