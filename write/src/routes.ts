import { kindOf, type Kind } from '../shared/kinds'
import type { Note } from '../shared/types'

// /draft/<name> for notes/<name>.md on the drafts branch, /live/<slug> for
// content/notes/<slug>.md on main, and /new/<id> for one not saved yet. A
// post’s are the same after /post, for posts/ and content/blog/. Each has
// /publish after it for the screen that publishes it, and /publish/changes for
// what an update changes
export type View = 'note' | 'publish' | 'changes'

export type Route =
  | { name: 'list'; kind: Kind }
  | { name: 'note'; key: string; path: string | null; view: View }

// Where each kind’s list is
export const listOf: Record<Kind, string> = { note: '/', post: '/blog' }

// The list a note or post, or the list itself, belongs to
export function listAddress(pathname: string) {
  return /^\/(post\/|blog)/.test(pathname) ? listOf.post : listOf.note
}

export function parseRoute(pathname: string): Route {
  const [, post = '', place, name, publish, changes] =
    pathname.match(
      /^\/(post\/)?(draft|live|new)\/([^/]+)(?:\/(publish)(?:\/(changes))?)?\/?$/
    ) ?? []
  if (!place)
    return { name: 'list', kind: pathname === listOf.post ? 'post' : 'note' }
  const view: View = changes ? 'changes' : publish ? 'publish' : 'note'
  const file = decodeURIComponent(name)
  if (place === 'new')
    return { name: 'note', key: `${post}new/${file}`, path: null, view }
  const folder = post
    ? { draft: 'posts', live: 'content/blog' }
    : { draft: 'notes', live: 'content/notes' }
  const path = `${folder[place as 'draft' | 'live']}/${file}.md`
  return { name: 'note', key: path, path, view }
}

// The note’s own address, from any of its screens
export function noteAddress(pathname: string) {
  return pathname.replace(/\/publish(\/changes)?\/?$/, '')
}

export function addressOf(note: Pick<Note, 'path' | 'branch'>) {
  const name = encodeURIComponent(note.path.replace(/^.*\/|\.md$/g, ''))
  const post = kindOf(note.path) === 'post' ? '/post' : ''
  return `${post}/${note.branch === 'main' ? 'live' : 'draft'}/${name}`
}

export function newAddress(kind: Kind) {
  return `${kind === 'post' ? '/post' : ''}/new/${crypto
    .randomUUID()
    .slice(0, 8)}`
}
