// The rule scripts/process-notes.js uses. The Process notes action renames any
// note whose filename doesn’t match its title, so the two have to agree
export function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}
