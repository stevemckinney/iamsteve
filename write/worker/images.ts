import type { Kind } from '../shared/kinds'
import { GitHubError, type GitHub } from './github'
import { HttpError } from './http'

// An image waits on the drafts branch until its note goes live, then goes on
// main beside the site’s other images. A note names it by its address on the
// site, so nothing in the note changes as it moves. A post’s is where
// /new-post and /publish have them
const folders: Record<Kind, { drafts: string; main: string; site: string }> = {
  note: {
    drafts: 'images/notes',
    main: 'public/images/notes',
    site: '/images/notes',
  },
  post: {
    drafts: 'posts/images',
    main: 'public/images/blog',
    site: '/images/blog',
  },
}

export const types = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
} as const

export type ImageType = keyof typeof types

const named: Record<Kind, RegExp> = {
  note: /\/images\/notes\/([\w.-]+\.(?:png|jpg|gif|webp|avif))\b/g,
  // Those made by hand can have other names, such as chart@2x.png
  post: /\/images\/blog\/([\w@.-]+\.(?:png|jpe?g|gif|webp|avif|svg))\b/g,
}

// Named for its note and what’s in it, so sending the same image twice, as a
// retry on a weak signal does, finds the first one rather than adding another
export async function uploadImage(
  gh: GitHub,
  input: { kind: Kind; name: string; type: ImageType; data: string }
) {
  const { drafts, site } = folders[input.kind]
  const bytes = Uint8Array.from(atob(input.data), (c) => c.charCodeAt(0))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hash = Array.from(new Uint8Array(digest).slice(0, 4), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
  const file = `${input.name}-${hash}.${types[input.type]}`
  try {
    await gh.request('PUT', `/contents/${drafts}/${file}`, {
      message: `Add image: ${file}`,
      content: input.data,
      branch: 'drafts',
    })
  } catch (error) {
    // 422 without a sha means it’s there already
    if (!(error instanceof GitHubError && error.status === 422)) throw error
  }
  return { src: `${site}/${file}` }
}

// For the note on screen: from the drafts branch while it waits, and from main
// once it’s live
export async function findImage(gh: GitHub, kind: Kind, file: string) {
  for (const branch of ['drafts', 'main'] as const) {
    const folder = folders[kind][branch]
    try {
      return await gh.raw(`/contents/${folder}/${file}?ref=${branch}`)
    } catch (error) {
      if (!(error instanceof GitHubError && error.status === 404)) throw error
    }
  }
  throw new HttpError(404, 'No image by that name')
}

interface Image {
  sha: string
  // Where it waits, and where it goes
  from: string
  path: string
  base64: string
}

// The images a note or post shows that are only on the drafts branch so far,
// as files to go on main with it. A post’s featured image is in the top of its
// file, so this reads the whole of it
export async function carryImages(gh: GitHub, text: string) {
  const carried: Image[] = []
  for (const kind of ['note', 'post'] as const) {
    const names = new Set(
      [...text.matchAll(named[kind])].map((match) => match[1])
    )
    if (!names.size) continue
    const { drafts, main } = folders[kind]
    const { waiting, live } = await list(gh, drafts, main)
    for (const name of names) {
      const sha = waiting.get(name)
      if (!sha || live.has(name)) continue
      const blob = await gh.request<{ content: string }>(
        'GET',
        `/git/blobs/${sha}`
      )
      carried.push({
        sha,
        from: `${drafts}/${name}`,
        path: `${main}/${name}`,
        base64: blob.content.replace(/\s/g, ''),
      })
    }
  }
  return carried
}

// Off the drafts branch once they’re live. Left there if it fails, which does
// no harm
export async function clearImages(gh: GitHub, images: Image[]) {
  for (const { from, sha } of images) {
    await gh
      .request('DELETE', `/contents/${from}`, {
        message: `Remove published image: ${from.replace(/^.*\//, '')}`,
        sha,
        branch: 'drafts',
      })
      .catch(() => undefined)
  }
}

interface Folder {
  entries: { name: string; oid: string }[]
}

// GitHub’s REST API stops at a thousand files in a folder, and the blog’s
// images are close to that, so this asks for them the other way
async function list(gh: GitHub, drafts: string, main: string) {
  const { repository } = await gh.graphql<{
    repository: { waiting: Folder | null; live: Folder | null }
  }>(`query Images($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    waiting: object(expression: "drafts:${drafts}") { ...names }
    live: object(expression: "main:${main}") { ...names }
  }
}
fragment names on GitObject {
  ... on Tree { entries { name oid } }
}`)
  const names = (folder: Folder | null) =>
    new Map(folder?.entries.map((entry) => [entry.name, entry.oid]))
  return { waiting: names(repository.waiting), live: names(repository.live) }
}
