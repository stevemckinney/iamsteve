import { useSyncExternalStore } from 'react'
import { kindOf, kinds, type SiteId } from '../shared/kinds'
import type { Note, NoteList, Post } from '../shared/types'
import { api, ApiError } from './api'

// A site’s drafts and notes on GitHub, loaded once and kept up to date as the
// app changes them
interface Lists {
  list: NoteList | null
  error: ApiError | null
}

interface State {
  sites: Record<SiteId, Lists>
  // The posts on the site, loaded the first time they’re looked at
  posts: Post[] | null
  postsError: ApiError | null
  // Those opened since, by path, with their text. Null when it’s gone
  opened: Record<string, Note | null>
}

let state: State = {
  sites: {
    iamsteve: { list: null, error: null },
    parchment: { list: null, error: null },
  },
  posts: null,
  postsError: null,
  opened: {},
}
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

function setSite(site: SiteId, next: Partial<Lists>) {
  set({ sites: { ...state.sites, [site]: { ...state.sites[site], ...next } } })
}

export function useNotes(site: SiteId) {
  const { sites, ...rest } = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state
  )
  return { ...sites[site], ...rest }
}

const pending: Partial<Record<SiteId, Promise<void>>> = {}

export function loadNotes(site: SiteId) {
  return (pending[site] ??= api
    .list(site)
    .then((list) => setSite(site, { list, error: null }))
    .catch((error) => setSite(site, { error: asApiError(error) }))
    .finally(() => {
      delete pending[site]
    }))
}

// Every site’s
export function refreshNotes(except?: SiteId) {
  const ids = Object.keys(state.sites) as SiteId[]
  return Promise.all(ids.filter((site) => site !== except).map(loadNotes))
}

let pendingPosts: Promise<void> | null = null

export function loadPosts() {
  pendingPosts ??= api
    .posts()
    .then((posts) => {
      // One that’s changed since it was opened loads again next time
      const opened = Object.fromEntries(
        Object.entries(state.opened).filter(
          ([path, note]) =>
            note &&
            posts.some((post) => post.path === path && post.sha === note.sha)
        )
      )
      set({ posts, opened, postsError: null })
    })
    .catch((error) => set({ postsError: asApiError(error) }))
    .finally(() => {
      pendingPosts = null
    })
  return pendingPosts
}

// Only once they’ve been looked at
export function refreshPosts() {
  if (state.posts) void loadPosts()
}

export async function openPost(path: string) {
  if (state.opened[path]) return
  const note = await api.post(path).catch((error) => {
    if (error instanceof ApiError && error.status === 404) return null
    throw asApiError(error)
  })
  set({ opened: { ...state.opened, [path]: note } })
}

function asApiError(error: unknown) {
  return error instanceof ApiError ? error : new ApiError(0, String(error))
}

// A post that’s live isn’t in the list with its text, so it loads by itself
export function isLivePost(path: string) {
  return path.startsWith('content/blog/')
}

// Swaps a note in the list for its new version, or takes it out
export function replaceNote(old: { path: string } | null, note: Note | null) {
  const without = <T extends { path: string }>(notes: T[]) =>
    notes.filter((item) => item.path !== old?.path && item.path !== note?.path)
  const onBlog = note && isLivePost(note.path)
  const next: Partial<State> = {}
  const path = note?.path ?? old?.path
  const site = path && kinds[kindOf(path)].site
  const list = site && state.sites[site].list
  if (list) {
    const drafts = without(list.drafts)
    const live = without(list.live)
    if (note && !onBlog) (note.branch === 'main' ? live : drafts).unshift(note)
    setSite(site, { list: { drafts, live } })
  }
  if (state.posts) {
    next.posts = [...without(state.posts), ...(onBlog ? [note] : [])].sort(
      (a, b) => b.data.date.localeCompare(a.data.date)
    )
  }
  if (onBlog || (old && isLivePost(old.path))) {
    next.opened = { ...state.opened }
    if (old) delete next.opened[old.path]
    if (onBlog) next.opened[note.path] = note
  }
  set(next)
}

export const currentList = (site: SiteId) => state.sites[site].list
export const currentPosts = () => state.posts

export function findNote(path: string) {
  if (isLivePost(path)) return state.opened[path] ?? undefined
  const list = state.sites[kinds[kindOf(path)].site].list
  return list
    ? [...list.drafts, ...list.live].find((note) => note.path === path)
    : undefined
}
