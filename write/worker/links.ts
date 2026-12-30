import { kinds, kindsOf, slugOf, type Kind, type SiteId } from '../shared/kinds'
import type { Link } from '../shared/types'
import { read } from './frontmatter'
import type { GitHub } from './github'

// Everything on the site, in one request, to link to
const linksQuery = (
  site: SiteId
) => `query Links($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ${kindsOf(site)
      .map(
        (kind) =>
          `${kind}: object(expression: "main:${kinds[kind].files.main}") { ...files }`
      )
      .join('\n    ')}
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

// What the site shows: a post once it’s open, and the rest once they’re
// published
const shown: Record<Kind, string> = {
  note: 'published',
  post: 'open',
  guide: 'published',
}

export async function listLinks(
  gh: GitHub,
  site: SiteId = 'iamsteve'
): Promise<Link[]> {
  const { repository } = await gh.graphql<{
    repository: Partial<Record<Kind, Tree | null>>
  }>(linksQuery(site))
  return kindsOf(site)
    .flatMap((kind) =>
      (repository[kind]?.entries ?? []).flatMap((entry): Link[] => {
        const text = entry.object?.text
        if (entry.type !== 'blob' || !entry.name.endsWith('.md') || !text)
          return []
        const { data } = read(text.slice(0, text.indexOf('\n---', 4) + 4))
        if (data.status !== shown[kind] || typeof data.title !== 'string')
          return []
        const path = `${kinds[kind].files.main}/${entry.name}`
        return [
          {
            kind,
            title: data.title,
            url: `/${kinds[kind].address}/${slugOf(path)}`,
            date: typeof data.date === 'string' ? data.date : '',
          },
        ]
      })
    )
    .sort((a, b) => b.date.localeCompare(a.date))
}
