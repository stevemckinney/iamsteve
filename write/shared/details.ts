import { slugify } from './slug'
import type { Details, NoteData } from './types'

const keys = ['summary', 'metadesc', 'categories', 'large', 'medium'] as const

export function detailsOf(data: Details): Details {
  return Object.fromEntries(keys.map((key) => [key, data[key]]))
}

// Left out, empty and null are all the same: nothing there
export function sameDetails(a: Details, b: Details) {
  const text = (data: Details) =>
    JSON.stringify(keys.map((key) => (data[key]?.length ? data[key] : null)))
  return text(a) === text(b)
}

// A post’s address is the one it was given, or comes from its title as a
// note’s does
export function postSlug(data: Pick<NoteData, 'title' | 'fileroot'>) {
  return slugify(data.fileroot ?? '') || slugify(data.title)
}

// What a post can’t go live without
export function missingFrom(data: Details) {
  return {
    category: !data.categories?.length,
    summary: !data.summary?.trim(),
  }
}
