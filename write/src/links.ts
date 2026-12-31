import { kindOf, kinds, slugOf, type SiteId } from '../shared/kinds'
import type { Link } from '../shared/types'
import { api } from './api'
import { currentList, currentPosts } from './store'

// What’s on a site, loaded the first time something links to it and kept on
// the device, so linking works without a signal too
const keys: Record<SiteId, string> = {
  iamsteve: 'write-links',
  parchment: 'write-links-parchment',
}
const saved: Partial<Record<SiteId, Link[]>> = {}
const pending: Partial<Record<SiteId, Promise<void>>> = {}

function read(site: SiteId): Link[] {
  try {
    return JSON.parse(localStorage.getItem(keys[site]) ?? '[]')
  } catch {
    return []
  }
}

function load(site: SiteId) {
  return (pending[site] ??= api.links(site).then(
    (links) => {
      saved[site] = links
      try {
        localStorage.setItem(keys[site], JSON.stringify(links))
      } catch {
        // Kept in memory alone
      }
    },
    // Tried again next time
    () => void delete pending[site]
  ))
}

// With those published since the site’s list loaded, which the app already
// knows of
export async function findLinks(site: SiteId): Promise<Link[]> {
  saved[site] ??= read(site)
  if (!saved[site].length) await load(site)
  else void load(site)
  const posts = (currentPosts() ?? []).filter(
    (post) =>
      post.data.status === 'open' && kinds[kindOf(post.path)].site === site
  )
  const live = [...(currentList(site)?.live ?? []), ...posts].map(
    ({ path, data }): Link => {
      const kind = kindOf(path)
      return {
        kind,
        title: data.title,
        url: `/${kinds[kind].address}/${slugOf(path)}`,
        date: data.date,
      }
    }
  )
  const urls = new Set(live.map((link) => link.url))
  return [...live, ...saved[site].filter((link) => !urls.has(link.url))].sort(
    (a, b) => b.date.localeCompare(a.date)
  )
}
