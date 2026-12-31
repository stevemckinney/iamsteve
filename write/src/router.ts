import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

import { listAddress, noteAddress } from './routes'

const lastKey = 'write-last'

// The note it was left on, or the list, so opening it from the Home Screen
// returns there, as Notes does. The publish screens return to their note
function remember(path: string) {
  try {
    localStorage.setItem(lastKey, noteAddress(path))
  } catch {
    // No storage, so it opens on the list
  }
}

// Opened on the list, it goes to the note it was left on
try {
  const last = localStorage.getItem(lastKey)
  if (location.pathname === '/' && last) history.replaceState(null, '', last)
} catch {
  // No storage, so it opens on the list
}
remember(location.pathname)

// Where the app is, and a count of the times it moved to another note or the
// list, so a screen keeps its state when only its address changes, as a new
// draft’s does once it’s saved, or as a note’s does going to publish it
let current = { path: location.pathname, visit: 0 }
const listeners = new Set<() => void>()

function emit(direction?: 'forward' | 'back') {
  const update = () => {
    const path = location.pathname
    const same = noteAddress(path) === noteAddress(current.path)
    current = { path, visit: same ? current.visit : current.visit + 1 }
    remember(path)
    for (const listener of listeners) listener()
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!direction || !document.startViewTransition || reduced) return update()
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
  else navigate(listAddress(location.pathname), 'back')
}

// To another list, or a draft’s new place, instead of where it is now, so going
// back doesn’t return to it
export function switchTo(path: string) {
  history.replaceState(null, '', path)
  emit()
  scrollTo(0, 0)
}

export function openNote(path: string) {
  history.pushState({ fromList: true }, '', path)
  emit('forward')
}

// Into the note’s publish screen, or from there to its changes, so the back
// button and the phone’s back gesture return along the history
export function openFurther(path: string) {
  history.pushState({ ...history.state, further: true }, '', path)
  emit('forward')
}

// Back from publishing to the note, or from its changes to publishing
export function goUp(path: string) {
  if (history.state?.further) history.back()
  else navigate(path, 'back')
}

// From the publish screen to the list once it’s live, past the note, whose
// address is old by then
export function leavePublished() {
  if (history.state?.further && history.state?.fromList) history.go(-2)
  else navigate(listAddress(location.pathname), 'back')
}

// The address changes without the screen moving
export function replacePath(path: string) {
  history.replaceState(history.state, '', path)
  remember(path)
}
