import { tweetAddress, type Tweet } from '../shared/tweet'
import { HttpError } from './http'

// What X’s oEmbed endpoint answers: the tweet as the blockquote its script
// would have turned into a card
export interface Embed {
  author_name: string
  author_url: string
  html: string
}

// Asks X once for a tweet, when it goes into a note, so the page needs
// nothing from X when it’s read
export async function findTweet(
  address: string,
  fetcher: typeof fetch = fetch
): Promise<Tweet> {
  const match = address.trim().match(tweetAddress)
  if (!match) throw new HttpError(400, 'That isn’t a tweet’s address')
  const [, handle, id] = match
  const query = new URLSearchParams({
    url: `https://twitter.com/${handle}/status/${id}`,
    omit_script: 'true',
    dnt: 'true',
  })
  const response = await fetcher(`https://publish.twitter.com/oembed?${query}`)
  if (response.status === 404 || response.status === 403) {
    throw new HttpError(404, 'X has no tweet at that address, or it’s private')
  }
  if (!response.ok) throw new HttpError(502, `X answered ${response.status}`)
  return readEmbed((await response.json()) as Embed, id)
}

const months = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

export function readEmbed(embed: Embed, id: string): Tweet {
  const handle = embed.author_url.replace(/\/+$/, '').split('/').pop()!
  const words = embed.html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? ''
  // The date the embed ends with, such as September 3, 2014
  const posted = embed.html.match(
    /<a href="[^"]*\/status\/\d+[^"]*">([A-Za-z]+) (\d{1,2}), (\d{4})<\/a>\s*<\/blockquote>/
  )
  const month = posted ? months.indexOf(posted[1].toLowerCase()) + 1 : 0
  return {
    url: `https://x.com/${handle}/status/${id}`,
    author: decode(embed.author_name),
    handle,
    date: month
      ? `${posted![3]}-${String(month).padStart(2, '0')}-${posted![2].padStart(
          2,
          '0'
        )}`
      : '',
    text: toMarkdown(words),
  }
}

// The tweet’s words as Markdown: its line breaks kept, a link as a link, a
// mention linking to the person and a hashtag as it reads. What MDX would
// take for code is escaped
function toMarkdown(html: string) {
  return html
    .split(/(<a [^>]*>[\s\S]*?<\/a>|<br\s*\/?>)/)
    .map((part) => {
      if (/^<br/.test(part)) return '\n'
      const link = part.match(/^<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>$/)
      if (!link) return escape(decode(part.replace(/<[^>]+>/g, '')))
      const href = decode(link[1])
      const words = decode(link[2].replace(/<[^>]+>/g, ''))
      if (words.startsWith('#')) return escape(words)
      const url = words.startsWith('@')
        ? `https://x.com/${words.slice(1)}`
        : href.replace(/[?&]ref_src=[^&]*/, '')
      return `[${escape(words)}](${url})`
    })
    .join('')
    .trim()
}

function escape(text: string) {
  return text.replace(/[\\{}<[\]]/g, (mark) => `\\${mark}`)
}

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
}

function decode(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code =
        name[1].toLowerCase() === 'x'
          ? parseInt(name.slice(2), 16)
          : parseInt(name.slice(1), 10)
      return String.fromCodePoint(code)
    }
    return entities[name.toLowerCase()] ?? whole
  })
}
