import type { Link } from '../shared/types'
import { api } from './api'
import { currentList } from './store'

// The site’s posts and notes, loaded the first time a note links to one and
// kept on the device, so linking works without a signal too
const key = 'write-links'
let saved: Link[] = read()
let pending: Promise<void> | null = null

function read(): Link[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]')
  } catch {
    return []
  }
}

function load() {
  pending ??= api.links().then(
    (links) => {
      saved = links
      try {
        localStorage.setItem(key, JSON.stringify(links))
      } catch {
        // Kept in memory alone
      }
    },
    // Tried again next time
    () => void (pending = null)
  )
  return pending
}

// With the notes published since the site’s list loaded, which the app
// already knows of
export async function findLinks(): Promise<Link[]> {
  if (!saved.length) await load()
  else void load()
  const live = (currentList()?.live ?? []).map(
    (note): Link => ({
      kind: 'note',
      title: note.data.title,
      url: `/notes/${note.path.replace(/^.*\/|\.md$/g, '')}`,
      date: note.data.date,
    })
  )
  const urls = new Set(live.map((link) => link.url))
  return [...live, ...saved.filter((link) => !urls.has(link.url))].sort(
    (a, b) => b.date.localeCompare(a.date)
  )
}
