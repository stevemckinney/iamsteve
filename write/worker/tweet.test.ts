import { describe, expect, it } from 'vitest'
import { findTweet, readEmbed, type Embed } from './tweet'

// X’s own example of what its oEmbed endpoint answers
const example: Embed = {
  author_name: 'US Department of the Interior',
  author_url: 'https://twitter.com/Interior',
  html: '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">Sunsets don&#39;t get much better than this one over <a href="https://twitter.com/GrandTetonNPS?ref_src=twsrc%5Etfw">@GrandTetonNPS</a>. <a href="https://twitter.com/hashtag/nature?src=hash&amp;ref_src=twsrc%5Etfw">#nature</a> <a href="https://twitter.com/hashtag/sunset?src=hash&amp;ref_src=twsrc%5Etfw">#sunset</a> <a href="http://t.co/YuKy2rcjyU">pic.twitter.com/YuKy2rcjyU</a></p>&mdash; US Department of the Interior (@Interior) <a href="https://twitter.com/Interior/status/507185938620219395?ref_src=twsrc%5Etfw">September 3, 2014</a></blockquote>\n',
}

describe('tweets', () => {
  it('reads who, when and what from X’s embed', () => {
    expect(readEmbed(example, '507185938620219395')).toEqual({
      url: 'https://x.com/Interior/status/507185938620219395',
      author: 'US Department of the Interior',
      handle: 'Interior',
      date: '2014-09-03',
      text: "Sunsets don't get much better than this one over [@GrandTetonNPS](https://x.com/GrandTetonNPS). #nature #sunset [pic.twitter.com/YuKy2rcjyU](http://t.co/YuKy2rcjyU)",
    })
  })

  it('keeps line breaks, and escapes what MDX would read as code', () => {
    const tweet = readEmbed(
      {
        ...example,
        html: '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">Line one<br>Line {two} &lt;3</p>&mdash; Someone (@someone) <a href="https://twitter.com/someone/status/1?ref_src=twsrc%5Etfw">December 1, 2026</a></blockquote>',
      },
      '1'
    )
    expect(tweet.text).toBe('Line one\nLine \\{two\\} \\<3')
    expect(tweet.date).toBe('2026-12-01')
  })

  it('asks X for the tweet at an address, and says when it’s not there', async () => {
    const asked: string[] = []
    const fetcher = (async (input: RequestInfo | URL) => {
      asked.push(String(input))
      return String(input).includes('missing')
        ? new Response('', { status: 404 })
        : Response.json(example)
    }) as typeof fetch

    const tweet = await findTweet(
      'https://x.com/Interior/status/507185938620219395?s=20',
      fetcher
    )
    expect(tweet.handle).toBe('Interior')
    expect(new URL(asked[0]).searchParams.get('url')).toBe(
      'https://twitter.com/Interior/status/507185938620219395'
    )

    const missing = await findTweet(
      'https://x.com/missing/status/1',
      fetcher
    ).catch((error) => error)
    expect(missing.status).toBe(404)
    const wrong = await findTweet('https://example.com', fetcher).catch(
      (error) => error
    )
    expect(wrong.status).toBe(400)
  })
})
