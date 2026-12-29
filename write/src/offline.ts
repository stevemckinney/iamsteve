import { useSyncExternalStore } from 'react'
import { kindOf } from '../shared/kinds'
import { api, ApiError } from './api'
import { clearLocal, readAllLocal, readLocal } from './local'
import { replaceNote } from './store'

function subscribe(listener: () => void) {
  addEventListener('online', listener)
  addEventListener('offline', listener)
  return () => {
    removeEventListener('online', listener)
    removeEventListener('offline', listener)
  }
}

// Whether the device has a connection, as far as it can tell
export function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true
  )
}

// The note open on screen saves itself, so syncing leaves it alone. Counted,
// as a screen closing can still be saving while the next one opens
const held = new Map<string, number>()

export function holdNote(key: string) {
  held.set(key, (held.get(key) ?? 0) + 1)
  let released = false
  return () => {
    if (released) return
    released = true
    const count = (held.get(key) ?? 1) - 1
    if (count) held.set(key, count)
    else held.delete(key)
  }
}

let running: Promise<void> | null = null

// Drafts written without a signal go to GitHub once there is one: every copy
// kept here, apart from the note open on screen. A live note’s edits wait for
// Publish changes, and a draft needs a title to be saved under. One that
// changed on another device too stays here, for its screen to ask which
// version to keep
export function syncDrafts() {
  running ??= (async () => {
    for (const local of readAllLocal()) {
      if (held.has(local.key) || local.base?.branch === 'main') continue
      if (!local.data.title.trim()) continue
      try {
        const note = await api.save({
          kind: kindOf(local.key),
          path: local.base?.path,
          sha: local.base?.sha,
          data: local.data,
          body: local.body,
          sent: local.sent,
        })
        // Opened and changed while it was on its way, the newer copy stays
        if (readLocal(local.key)?.edited === local.edited) clearLocal(local.key)
        replaceNote(local.base, note)
      } catch (error) {
        // Without a connection or a sign-in, the rest can’t go either
        if (
          error instanceof ApiError &&
          (error.status === 0 || error.status === 401)
        ) {
          break
        }
      }
    }
  })().finally(() => {
    running = null
  })
  return running
}
