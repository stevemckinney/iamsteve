import type { Note } from '../shared/types'

// /draft/<name> for notes/<name>.md on the drafts branch, /live/<slug> for
// content/notes/<slug>.md on main, and /new/<id> for one not saved yet. Each
// has /publish after it for the screen that publishes it, and
// /publish/changes for what an update changes
export type View = 'note' | 'publish' | 'changes'

export type Route =
  | { name: 'list' }
  | { name: 'note'; key: string; path: string | null; view: View }

export function parseRoute(pathname: string): Route {
  const [, kind, name, publish, changes] =
    pathname.match(
      /^\/(draft|live|new)\/([^/]+)(?:\/(publish)(?:\/(changes))?)?\/?$/
    ) ?? []
  if (!kind) return { name: 'list' }
  const view: View = changes ? 'changes' : publish ? 'publish' : 'note'
  const file = decodeURIComponent(name)
  if (kind === 'new')
    return { name: 'note', key: `new/${file}`, path: null, view }
  const path =
    kind === 'draft' ? `notes/${file}.md` : `content/notes/${file}.md`
  return { name: 'note', key: path, path, view }
}

// The note’s own address, from any of its screens
export function noteAddress(pathname: string) {
  return pathname.replace(/\/publish(\/changes)?\/?$/, '')
}

export function addressOf(note: Pick<Note, 'path' | 'branch'>) {
  const name = encodeURIComponent(note.path.replace(/^.*\/|\.md$/g, ''))
  return note.branch === 'main' ? `/live/${name}` : `/draft/${name}`
}

export function newAddress() {
  return `/new/${crypto.randomUUID().slice(0, 8)}`
}
