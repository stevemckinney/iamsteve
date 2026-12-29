// A note or a blog post, told by where its file is or, before it has one, by
// the key it’s kept under on the device: posts/…, content/blog/… and
// post/new/… are posts
export type Kind = 'note' | 'post'

export function kindOf(path: string): Kind {
  return /^(posts?|content\/blog)\//.test(path) ? 'post' : 'note'
}

// The name in its address on the site. A post’s file starts with its number,
// which the address drops
export function slugOf(path: string) {
  const name = path.replace(/^.*\/|\.md$/g, '')
  return kindOf(path) === 'post' ? name.replace(/^\d{4}-/, '') : name
}

export const siteFolder: Record<Kind, string> = { note: 'notes', post: 'blog' }
