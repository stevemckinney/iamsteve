import { useSyncExternalStore } from 'react'

function subscribe(listener: () => void) {
  addEventListener('scroll', listener, { passive: true })
  return () => removeEventListener('scroll', listener)
}

// Whether the page has moved under the header, which then takes a hairline
// along its foot, as iOS’s bars do
export function useScrolled() {
  return useSyncExternalStore(
    subscribe,
    () => scrollY > 0,
    () => false
  )
}
