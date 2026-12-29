import { kindOf, siteFolder, slugOf } from '../shared/kinds'
import type { Link } from '../shared/types'
import { api } from './api'
import { currentList, currentPosts } from './store'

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

// With those published since the site’s list loaded, which the app already
// knows of
export async function findLinks(): Promise<Link[]> {
  if (!saved.length) await load()
  else void load()
  const posts = (currentPosts() ?? []).filter(
    (post) => post.data.status === 'open'
  )
  const live = [...(currentList()?.live ?? []), ...posts].map(
    ({ path, data }): Link => ({
      kind: kindOf(path),
      title: data.title,
      url: `/${siteFolder[kindOf(path)]}/${slugOf(path)}`,
      date: data.date,
    })
  )
  const urls = new Set(live.map((link) => link.url))
  return [...live, ...saved.filter((link) => !urls.has(link.url))].sort(
    (a, b) => b.date.localeCompare(a.date)
  )
}
