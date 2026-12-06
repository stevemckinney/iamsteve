import type { Link } from '../shared/types'
import { read } from './frontmatter'
import type { GitHub } from './github'

// Every post and note on the site, in one request, for a note to link to
const linksQuery = `query Links($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    posts: object(expression: "main:content/blog") { ...files }
    notes: object(expression: "main:content/notes") { ...files }
  }
}
fragment files on GitObject {
  ... on Tree { entries { name type object { ... on Blob { text } } } }
}`

interface Tree {
  entries: {
    name: string
    type: string
    object: { text: string | null } | null
  }[]
}

// What the site shows: a post once it’s open, and a note once it’s
// published. A post’s address drops the number its file starts with
const kinds = {
  post: { status: 'open', base: '/blog/', name: /^\d{4}-|\.md$/g },
  note: { status: 'published', base: '/notes/', name: /\.md$/g },
} as const

export async function listLinks(gh: GitHub): Promise<Link[]> {
  const { repository } = await gh.graphql<{
    repository: { posts: Tree | null; notes: Tree | null }
  }>(linksQuery)
  const links = (tree: Tree | null, kind: Link['kind']) =>
    (tree?.entries ?? []).flatMap((entry): Link[] => {
      const text = entry.object?.text
      if (entry.type !== 'blob' || !entry.name.endsWith('.md') || !text)
        return []
      const { data } = read(text.slice(0, text.indexOf('\n---', 4) + 4))
      const { status, base, name } = kinds[kind]
      if (data.status !== status || typeof data.title !== 'string') return []
      return [
        {
          kind,
          title: data.title,
          url: base + entry.name.replace(name, ''),
          date: typeof data.date === 'string' ? data.date : '',
        },
      ]
    })
  return [
    ...links(repository.posts, 'post'),
    ...links(repository.notes, 'note'),
  ].sort((a, b) => b.date.localeCompare(a.date))
}
