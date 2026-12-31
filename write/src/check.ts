import { findHeading } from '../../lib/note-heading.mjs'
import { siteOf, type Kind } from '../shared/kinds'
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
  // Markdown alone leaves out a tag it doesn’t know, without a word
  if (!siteOf(kind).components) {
    const line = findTag(body)
    if (line)
      throw new ApiError(
        422,
        `Line ${line} has a component, which ${siteOf(kind).name} doesn’t have`
      )
    return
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

// The line of the first component in it, outside code
function findTag(body: string) {
  const blank = (code: string) => code.replace(/[^\n]/g, ' ')
  const text = body
    .replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, blank)
    .replace(/`[^`\n]*`/g, blank)
  const at = text.search(/<[A-Z]/)
  return at < 0 ? null : text.slice(0, at).split('\n').length
}
