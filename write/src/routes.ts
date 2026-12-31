import { kindOf, kinds, type Kind, type SiteId } from '../shared/kinds'
import type { Note } from '../shared/types'

// /draft/<name> for notes/<name>.md on the drafts branch, /live/<slug> for
// content/notes/<slug>.md on main, and /new/<id> for one not saved yet. A
// post’s are the same after /post, and a guide’s after /guide. Each has
// /publish after it for the screen that publishes it, and /publish/changes for
// what an update changes
export type View = 'note' | 'publish' | 'changes'

export type Route =
  | { name: 'list'; kind: Kind }
  | { name: 'note'; key: string; path: string | null; view: View }

// Where each kind’s list is
export const listOf: Record<Kind, string> = {
  note: '/',
  post: '/blog',
  guide: '/guides',
}

function kindIn(pathname: string): Kind {
  if (/^\/(post\/|blog)/.test(pathname)) return 'post'
  if (/^\/guides?(\/|$)/.test(pathname)) return 'guide'
  return 'note'
}

// The list that an address, or the list itself, belongs to
export function listAddress(pathname: string) {
  return listOf[kindIn(pathname)]
}

export function siteIn(pathname: string): SiteId {
  return kinds[kindIn(pathname)].site
}

// Before a note’s place in its address
const prefix: Record<Kind, string> = {
  note: '',
  post: 'post/',
  guide: 'guide/',
}

export function parseRoute(pathname: string): Route {
  const [, before = '', place, name, publish, changes] =
    pathname.match(
      /^\/(post\/|guide\/)?(draft|live|new)\/([^/]+)(?:\/(publish)(?:\/(changes))?)?\/?$/
    ) ?? []
  if (!place) return { name: 'list', kind: kindIn(pathname) }
  const view: View = changes ? 'changes' : publish ? 'publish' : 'note'
  const file = decodeURIComponent(name)
  if (place === 'new')
    return { name: 'note', key: `${before}new/${file}`, path: null, view }
  const { files } = kinds[kindIn(pathname)]
  const path = `${place === 'live' ? files.main : files.drafts}/${file}.md`
  return { name: 'note', key: path, path, view }
}

// The note’s own address, from any of its screens
export function noteAddress(pathname: string) {
  return pathname.replace(/\/publish(\/changes)?\/?$/, '')
}

export function addressOf(note: Pick<Note, 'path' | 'branch'>) {
  const name = encodeURIComponent(note.path.replace(/^.*\/|\.md$/g, ''))
  const before = prefix[kindOf(note.path)]
  return `/${before}${note.branch === 'main' ? 'live' : 'draft'}/${name}`
}

export function newAddress(kind: Kind) {
  return `/${prefix[kind]}new/${crypto.randomUUID().slice(0, 8)}`
}
