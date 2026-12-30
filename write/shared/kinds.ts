// The sites Bureau writes for, and what it writes for each. A new site, or a
// new kind of writing, is an entry here
export type SiteId = 'iamsteve' | 'parchment'
export type Kind = 'note' | 'post' | 'guide'

interface Site {
  name: string
  url: string
  repo: string
  // What builds it. Vercel reports its deploys to GitHub. Cloudflare doesn’t
  // where a token can read them, so its site says which commit it’s from
  host: 'Vercel' | 'Cloudflare'
  // Whether its Markdown takes the components Bureau can add, such as a chat
  components: boolean
  // For Claude, as it proofreads
  about: string
}

export const sites: Record<SiteId, Site> = {
  iamsteve: {
    name: 'iamsteve.me',
    url: 'https://iamsteve.me',
    repo: 'stevemckinney/iamsteve',
    host: 'Vercel',
    components: true,
    about: 'a blog about design and front-end code',
  },
  parchment: {
    name: 'parchment.studio',
    url: 'https://parchment.studio',
    repo: 'stevemckinney/parchment',
    host: 'Cloudflare',
    components: false,
    about:
      'a design studio’s website, whose guides are read by people running a business rather than by designers',
  },
}

interface Entry {
  site: SiteId
  // What its list is called
  title: string
  // The folders its files are in, on each branch, and in its address
  files: { drafts: string; main: string }
  address: string
  // An image waits on the drafts branch until what it’s in goes live, then
  // goes on main beside the site’s other images. It’s named by its address on
  // the site, so nothing in the text changes as it moves
  images: { drafts: string; main: string; site: string }
}

export const kinds: Record<Kind, Entry> = {
  note: {
    site: 'iamsteve',
    title: 'Notes',
    files: { drafts: 'notes', main: 'content/notes' },
    address: 'notes',
    images: {
      drafts: 'images/notes',
      main: 'public/images/notes',
      site: '/images/notes',
    },
  },
  post: {
    site: 'iamsteve',
    title: 'Blog',
    files: { drafts: 'posts', main: 'content/blog' },
    address: 'blog',
    images: {
      drafts: 'posts/images',
      main: 'public/images/blog',
      site: '/images/blog',
    },
  },
  guide: {
    site: 'parchment',
    title: 'Guides',
    files: { drafts: 'guides', main: 'src/content/guides' },
    address: 'guides',
    images: {
      drafts: 'images/guides',
      main: 'public/images/guides',
      site: '/images/guides',
    },
  },
}

export const kindsOf = (site: SiteId) =>
  (Object.keys(kinds) as Kind[]).filter((kind) => kinds[kind].site === site)

export const siteOf = (kind: Kind) => sites[kinds[kind].site]

// Told by where its file is or, before it has one, by the key it’s kept under
// on the device, such as post/new/…. No two kinds share a folder, on whichever
// site, so copies kept by path never clash
export function kindOf(path: string): Kind {
  if (/^(posts?|content\/blog)\//.test(path)) return 'post'
  if (/^(guides?|src\/content\/guides)\//.test(path)) return 'guide'
  return 'note'
}

// The name in its address on the site. A post’s file starts with its number,
// which the address drops
export function slugOf(path: string) {
  const name = path.replace(/^.*\/|\.md$/g, '')
  return kindOf(path) === 'post' ? name.replace(/^\d{4}-/, '') : name
}
