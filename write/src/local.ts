import type { Branch, NoteData } from '../shared/types'

// What’s typed is kept on the device as it changes, so a lapsed sign-in, a
// dropped connection or a closed tab never loses any of it
export interface Local {
  key: string
  base: { path: string; branch: Branch; sha: string } | null
  data: NoteData
  body: string
  edited: number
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

// Notes started here that haven’t reached GitHub yet
export function localDrafts(): Local[] {
  const drafts: Local[] = []
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith(`${prefix}new/`)) continue
      const local = readLocal(key.slice(prefix.length))
      if (local && (local.data.title || local.body)) drafts.push(local)
    }
  } catch {
    // No storage, so nothing kept here
  }
  return drafts.sort((a, b) => b.edited - a.edited)
}
