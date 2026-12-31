import { kinds, siteOf, type Kind } from '../shared/kinds'
import type { Note, NoteData } from '../shared/types'
import { api, ApiError } from './api'
import { imageSource } from './editor/images'
import { toBase64 } from './files'

const image = /(?<=\]\()\/images\/[\w@./-]+(?=[)\s])/g
const link = /(?<!!\[[^\]\n]*)\]\(\/(?!\/)/g

// Outside code, which stays as it’s written
function outsideCode(text: string, change: (prose: string) => string) {
  return text
    .split(/(^(?:`{3,}|~{3,})[^]*?^(?:`{3,}|~{3,})[^\n]*$|`[^`\n]+`)/m)
    .map((part, i) => (i % 2 ? part : change(part)))
    .join('')
}

export function imagesIn(text: string) {
  const found = new Set<string>()
  outsideCode(text, (prose) => {
    for (const [src] of prose.matchAll(image)) found.add(src)
    return prose
  })
  return [...found]
}

// The text as another site needs it. A link to a page on the site it’s leaving
// has to say which site that is, and its images have new addresses
export function rewrite(text: string, from: Kind, images: Map<string, string>) {
  return outsideCode(text, (prose) =>
    prose
      .replace(link, `](${siteOf(from).url}/`)
      .replace(image, (src) => images.get(src) ?? siteOf(from).url + src)
  )
}

// What a guide has no place for
export function leavesBehind(data: NoteData, to: Kind) {
  if (to === 'post') return false
  return !!(data.categories?.length || data.metadesc || data.large)
}

// Copies a draft to another site’s drafts, with its images. Whoever asks takes
// the first away once this is saved, so there’s never a time without one
export async function copyDraft(
  from: Kind,
  to: Kind,
  { data, body }: { data: NoteData; body: string }
): Promise<Note> {
  const images = new Map<string, string>()
  const { site } = kinds[from].images
  for (const src of imagesIn(body)) {
    // One that isn’t Bureau’s stays where it is, and is shown from there
    if (!src.startsWith(`${site}/`)) continue
    const file = await fetchImage(src)
    if (!file) continue
    const name = src
      .replace(/^.*\//, '')
      .replace(/(-[0-9a-f]{8})?\.\w+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80)
    const sent = await api.image({
      kind: to,
      name: name || 'image',
      type: file.type,
      data: await toBase64(file),
    })
    images.set(src, sent.src)
  }
  return api.save({
    kind: to,
    data: {
      title: data.title,
      date: data.date,
      status: 'draft',
      summary: data.summary,
    },
    body: rewrite(body, from, images),
  })
}

async function fetchImage(src: string) {
  let response: Response
  try {
    response = await fetch(imageSource(src))
  } catch {
    throw new ApiError(0, 'You’re offline')
  }
  if (response.status === 404) return null
  if (!response.ok)
    throw new ApiError(response.status, 'Couldn’t read one of its images')
  return response.blob()
}
