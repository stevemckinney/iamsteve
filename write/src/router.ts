import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

// Where the app is, and a count of the times it moved, so a screen keeps its
// state when only its address changes, as a new draft’s does once it’s saved
let current = { path: location.pathname, visit: 0 }
const listeners = new Set<() => void>()

function emit(direction: 'forward' | 'back') {
  const update = () => {
    current = { path: location.pathname, visit: current.visit + 1 }
    for (const listener of listeners) listener()
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduced) return update()
  document.documentElement.dataset.direction = direction
  document.startViewTransition(() => flushSync(update))
}

addEventListener('popstate', () => emit('back'))

export function useLocation() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current
  )
}

export function navigate(
  path: string,
  direction: 'forward' | 'back' = 'forward'
) {
  history.pushState(null, '', path)
  emit(direction)
}

// Going back to the list returns along the history when it came from there,
// so the phone’s own back gesture and the app’s agree
export function goBack() {
  if (history.state?.fromList) history.back()
  else navigate('/', 'back')
}

export function openNote(path: string) {
  history.pushState({ fromList: true }, '', path)
  emit('forward')
}

// The address changes without the screen moving
export function replacePath(path: string) {
  history.replaceState(history.state, '', path)
}
