import type { Note } from '../shared/types'

// /draft/<name> for notes/<name>.md on the drafts branch, /live/<slug> for
// content/notes/<slug>.md on main, and /new/<id> for one not saved yet
export type Route =
  | { name: 'list' }
  | { name: 'note'; key: string; path: string | null }

export function parseRoute(pathname: string): Route {
  const [, kind, name] =
    pathname.match(/^\/(draft|live|new)\/([^/]+)\/?$/) ?? []
  if (!kind) return { name: 'list' }
  const file = decodeURIComponent(name)
  if (kind === 'new') return { name: 'note', key: `new/${file}`, path: null }
  const path =
    kind === 'draft' ? `notes/${file}.md` : `content/notes/${file}.md`
  return { name: 'note', key: path, path }
}

export function addressOf(note: Pick<Note, 'path' | 'branch'>) {
  const name = encodeURIComponent(note.path.replace(/^.*\/|\.md$/g, ''))
  return note.branch === 'main' ? `/live/${name}` : `/draft/${name}`
}

export function newAddress() {
  return `/new/${crypto.randomUUID().slice(0, 8)}`
}
