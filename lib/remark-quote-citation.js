import { SKIP, visit } from 'unist-util-visit'

/**
 * Remark plugin that gives a quote its citation. A blockquote whose last line
 * starts with an em dash takes that line as its caption:
 *
 * > Less is more.
 * >
 * > — [Jakub Krehel](https://jakub.kr)
 *
 * It becomes a figure, with the quote and a figcaption, and a link in the
 * citation gives the quote its cite address. It's plain Markdown, so it reads
 * the same in iA Writer and in the Markdown copy of a page. Runs after
 * smartypants, which makes -- an em dash.
 */
export default function remarkQuoteCitation() {
  return (tree) => {
    visit(tree, 'blockquote', (node, index, parent) => {
      if (!parent || index === undefined) return
      const caption = takeCitation(node)
      if (!caption) return
      const link = caption.find((child) => child.type === 'link')
      if (link) {
        node.data = {
          ...node.data,
          hProperties: { ...node.data?.hProperties, cite: link.url },
        }
      }
      parent.children[index] = {
        type: 'quoteFigure',
        data: {
          hName: 'figure',
          hProperties: {
            className: ['my-4', '[&>blockquote]:my-0', '[&>figcaption]:ps-4.5'],
          },
        },
        children: [
          node,
          {
            type: 'quoteCitation',
            data: { hName: 'figcaption' },
            children: caption,
          },
        ],
      }
      return SKIP
    })
  }
}

// The citation, taken off the end of the quote: its last line, when that
// starts with an em dash. As a paragraph of its own it needs a quote above it
function takeCitation(quote) {
  const paragraph = quote.children.at(-1)
  if (paragraph?.type !== 'paragraph') return null
  const { children } = paragraph

  // Where the paragraph's last line starts, after its last line break
  let index = 0
  let offset = 0
  for (let i = children.length - 1; i >= 0; i--) {
    const child = children[i]
    if (child.type === 'break') {
      index = i + 1
      break
    }
    if (child.type === 'text' && child.value.includes('\n')) {
      index = i
      offset = child.value.lastIndexOf('\n') + 1
      break
    }
  }

  const start = children[index]
  if (start?.type !== 'text' || !start.value.slice(offset).startsWith('—')) {
    return null
  }
  const caption = [
    { type: 'text', value: start.value.slice(offset) },
    ...children.slice(index + 1),
  ]

  if (index === 0 && offset === 0) {
    if (quote.children.length < 2) return null
    quote.children.pop()
  } else {
    const before = start.value.slice(0, offset).replace(/\n$/, '')
    paragraph.children = [
      ...children.slice(0, index),
      ...(before ? [{ ...start, value: before }] : []),
    ]
    if (paragraph.children.at(-1)?.type === 'break') paragraph.children.pop()
  }
  return caption
}
