import { useSyncExternalStore } from 'react'
import type { Note, NoteList } from '../shared/types'
import { api, ApiError } from './api'

// The notes on GitHub, loaded once and kept up to date as the app changes them
interface State {
  list: NoteList | null
  error: ApiError | null
  loading: boolean
}

let state: State = { list: null, error: null, loading: false }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

export function useNotes() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state
  )
}

let pending: Promise<void> | null = null

export function loadNotes() {
  pending ??= api
    .list()
    .then((list) => set({ list, error: null }))
    .catch((error) =>
      set({
        error:
          error instanceof ApiError ? error : new ApiError(0, String(error)),
      })
    )
    .finally(() => {
      pending = null
      set({ loading: false })
    })
  set({ loading: true })
  return pending
}

// Swaps a note in the list for its new version, or takes it out
export function replaceNote(old: { path: string } | null, note: Note | null) {
  if (!state.list) return
  const without = (notes: Note[]) =>
    notes.filter((item) => item.path !== old?.path && item.path !== note?.path)
  const drafts = without(state.list.drafts)
  const live = without(state.list.live)
  if (note) (note.branch === 'main' ? live : drafts).unshift(note)
  set({ list: { drafts, live } })
}

export const currentList = () => state.list

export function findNote(path: string) {
  return state.list
    ? [...state.list.drafts, ...state.list.live].find(
        (note) => note.path === path
      )
    : undefined
}
