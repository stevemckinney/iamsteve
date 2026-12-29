import { findHeading } from '../../lib/note-heading.mjs'
import type { Kind } from '../shared/kinds'
import { ApiError } from './api'

// The site builds notes with MDX, which stops at markup it can’t read, such
// as a tag left open or a curly quote round a prop, and with it the whole
// site’s build. So a note is compiled here before it goes to main. Loaded
// only to publish, as MDX’s compiler outweighs the rest of the app
export async function checkBody(body: string, kind: Kind) {
  // The same rule the Worker holds a note to, here so it shows before
  // anything is sent. A post keeps such a line
  const heading = kind === 'note' && findHeading(body)
  if (heading) {
    const line = body.slice(0, heading.start).split('\n').length
    throw new ApiError(
      422,
      `Line ${line} starts with “# ”, which the site takes out. A heading takes ## instead`
    )
  }
  let mdx: [typeof import('@mdx-js/mdx'), typeof import('remark-gfm')]
  try {
    mdx = await Promise.all([import('@mdx-js/mdx'), import('remark-gfm')])
  } catch {
    throw new ApiError(0, 'Can’t reach the app’s server to check it')
  }
  const [{ compile }, { default: remarkGfm }] = mdx
  try {
    await compile(body, { remarkPlugins: [remarkGfm] })
  } catch (error) {
    const { line, reason = String(error) } = error as {
      line?: number
      reason?: string
    }
    // A tag left open at the end only says where it opened in its reason
    const at = line ?? reason.match(/\((\d+):\d+-/)?.[1]
    throw new ApiError(
      422,
      `${
        at ? `Line ${at}` : 'Something in it'
      } would stop the site building: ${reason}`
    )
  }
}
