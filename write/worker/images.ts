import { GitHubError, type GitHub } from './github'
import { HttpError } from './http'

// An image waits on the drafts branch until its note goes live, then goes on
// main beside the site’s other images. A note names it by its address on the
// site, so nothing in the note changes as it moves
export const folders = {
  drafts: 'images/notes',
  main: 'public/images/notes',
}

export const types = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
} as const

export type ImageType = keyof typeof types

const named = /\/images\/notes\/([\w.-]+\.(?:png|jpg|gif|webp|avif))\b/g

// Named for its note and what’s in it, so sending the same image twice, as a
// retry on a weak signal does, finds the first one rather than adding another
export async function uploadImage(
  gh: GitHub,
  input: { name: string; type: ImageType; data: string }
) {
  const bytes = Uint8Array.from(atob(input.data), (c) => c.charCodeAt(0))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hash = Array.from(new Uint8Array(digest).slice(0, 4), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
  const file = `${input.name}-${hash}.${types[input.type]}`
  try {
    await gh.request('PUT', `/contents/${folders.drafts}/${file}`, {
      message: `Add image: ${file}`,
      content: input.data,
      branch: 'drafts',
    })
  } catch (error) {
    // 422 without a sha means it’s there already
    if (!(error instanceof GitHubError && error.status === 422)) throw error
  }
  return { src: `/images/notes/${file}` }
}

// For the note on screen: from the drafts branch while it waits, and from main
// once it’s live
export async function findImage(gh: GitHub, file: string) {
  for (const [branch, folder] of [
    ['drafts', folders.drafts],
    ['main', folders.main],
  ]) {
    try {
      return await gh.raw(`/contents/${folder}/${file}?ref=${branch}`)
    } catch (error) {
      if (!(error instanceof GitHubError && error.status === 404)) throw error
    }
  }
  throw new HttpError(404, 'No image by that name')
}

// The images a note shows that are only on the drafts branch so far, as files
// to go on main with it
export async function carryImages(gh: GitHub, body: string) {
  const names = [...new Set([...body.matchAll(named)].map((match) => match[1]))]
  if (!names.length) return []
  const [waiting, live] = await Promise.all([
    list(gh, folders.drafts, 'drafts'),
    list(gh, folders.main, 'main'),
  ])
  const carried = []
  for (const name of names) {
    const sha = waiting.get(name)
    if (!sha || live.has(name)) continue
    const blob = await gh.request<{ content: string }>(
      'GET',
      `/git/blobs/${sha}`
    )
    carried.push({
      name,
      sha,
      path: `${folders.main}/${name}`,
      base64: blob.content.replace(/\s/g, ''),
    })
  }
  return carried
}

// Off the drafts branch once they’re live. Left there if it fails, which does
// no harm
export async function clearImages(
  gh: GitHub,
  images: { name: string; sha: string }[]
) {
  for (const { name, sha } of images) {
    await gh
      .request('DELETE', `/contents/${folders.drafts}/${name}`, {
        message: `Remove published image: ${name}`,
        sha,
        branch: 'drafts',
      })
      .catch(() => undefined)
  }
}

async function list(gh: GitHub, folder: string, branch: string) {
  try {
    const entries = await gh.request<{ name: string; sha: string }[]>(
      'GET',
      `/contents/${folder}?ref=${branch}`
    )
    return new Map(entries.map((entry) => [entry.name, entry.sha]))
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return new Map()
    throw error
  }
}
