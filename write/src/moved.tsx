import { Alert, Button, Link, ProgressBar } from '@parchment/loupe/ui'
import { useSyncExternalStore } from 'react'
import { readAllLocal } from './local'
import { siteIn } from './routes'
import { currentList, useNotes } from './store'

const address = 'https://bureau.iamsteve.me'

// The app was at write.iamsteve.me, and what’s typed is kept by address, so a
// copy there can’t be seen from here. The old address sends what it can to
// GitHub, and only then sends you on. Anything GitHub can’t take yet, such as
// edits to a live note, keeps the app open there until it’s dealt with
const old = location.hostname === 'write.iamsteve.me'

type Move = 'wait' | 'stay' | 'go'

let move: Move = old ? 'wait' : 'stay'
const listeners = new Set<() => void>()

function set(next: Move) {
  if (move !== 'wait') return
  move = next
  for (const listener of listeners) listener()
}

// On a weak signal, writing comes before moving
if (old) setTimeout(() => set('stay'), 8000)

export function useMove() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => move
  )
}

// Titles of what’s only on this device
export function leftHere() {
  return readAllLocal()
    .filter(({ data, body }) => data.title.trim() || body.trim())
    .map(({ data }) => data.title.trim() || 'Untitled')
}

// Once the drafts here have been sent, or couldn’t be
export function settle() {
  if (!old || move !== 'wait') return
  // With no list, there’s no signal or sign-in to move with
  if (!currentList(siteIn(location.pathname)) || leftHere().length)
    return set('stay')
  // From the Home Screen or the Dock it would open in a browser over this,
  // so there it says what to do instead
  const installed =
    matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && navigator.standalone === true)
  if (installed) return set('go')
  location.replace(address + location.pathname)
}

// In place of the app, while it checks and once it’s moved
export function Moved({ ready }: { ready: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
      {ready ? (
        <>
          <div className="flex flex-col gap-2">
            <h1 className="text-title">Write is now Bureau</h1>
            <p className="text-body text-muted">
              Open it in Safari and add it from there, then remove this one.
            </p>
          </div>
          <Link href={address} target="_blank" className="self-start">
            bureau.iamsteve.me
          </Link>
        </>
      ) : (
        <ProgressBar isIndeterminate aria-label="Opening" />
      )}
    </main>
  )
}

// Over the lists at the old address, while something’s keeping it open
export function MovedAlert() {
  // Drawn again as notes are saved or published
  useNotes('iamsteve')
  if (!old) return null
  const titles = leftHere()
  return (
    <Alert
      tone="info"
      title="Write is now Bureau"
      actions={
        titles.length ? undefined : (
          <Button
            variant="secondary"
            size="small"
            onPress={() => location.reload()}
          >
            Open Bureau
          </Button>
        )
      }
    >
      {titles.length
        ? `Finish ${new Intl.ListFormat('en-GB').format(
            titles.map((title) => `“${title}”`)
          )} first, as the changes are only on this device.`
        : undefined}
    </Alert>
  )
}
