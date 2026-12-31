import { kindOf, type Kind } from '../shared/kinds'
import type { Branch, NoteData, Sent } from '../shared/types'

// What’s typed is kept on the device as it changes, so a lapsed sign-in, a
// dropped connection or a closed tab never loses any of it
export interface Local {
  key: string
  base: { path: string; branch: Branch; sha: string } | null
  data: NoteData
  body: string
  edited: number
  // Saves that went without an answer, which may have landed all the same
  sent?: Sent[]
}

const prefix = 'write:'

export function readLocal(key: string): Local | null {
  try {
    const text = localStorage.getItem(prefix + key)
    return text ? (JSON.parse(text) as Local) : null
  } catch {
    return null
  }
}

export function writeLocal(local: Local) {
  try {
    localStorage.setItem(prefix + local.key, JSON.stringify(local))
  } catch {
    // Storage can be full or off in a private window. The note still saves to
    // GitHub, only without the copy here
  }
}

export function clearLocal(key: string) {
  try {
    localStorage.removeItem(prefix + key)
  } catch {
    // Nothing to clear
  }
}

// Every copy kept here, newest first
export function readAllLocal(): Local[] {
  const all: Local[] = []
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith(prefix)) continue
      const local = readLocal(key.slice(prefix.length))
      if (local) all.push(local)
    }
  } catch {
    // No storage, so nothing kept here
  }
  return all.sort((a, b) => b.edited - a.edited)
}

// Those of a kind started here that haven’t reached GitHub yet
export function localDrafts(kind: Kind) {
  return readAllLocal().filter(
    (local) =>
      /^(post\/|guide\/)?new\//.test(local.key) &&
      kindOf(local.key) === kind &&
      (local.data.title || local.body)
  )
}
