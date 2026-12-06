import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete'
import { EditorView } from '@codemirror/view'
import type { Link } from '../../shared/types'

// Words match a title however they’re cased, accented or quoted
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase()

export function matchLinks(links: Link[], query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return links.filter((link) => {
    const title = fold(link.title)
    return words.every((word) => title.includes(word))
  })
}

// Typing [[ finds a post or note by its title and links to it, as does the
// address of a link, such as the one ⌘K leaves the cursor in
export function linkSource(find: () => Promise<Link[]>) {
  return async (
    context: CompletionContext
  ): Promise<CompletionResult | null> => {
    const words = context.matchBefore(/\[\[[^[\]\n]*$/)
    const address = words ? null : context.matchBefore(/\]\([^()\s]*$/)
    const match = words ?? address
    if (!match) return null
    const query = match.text.slice(2)
    // An address being written out, rather than a title
    if (address && /^(\/|#|[a-z]+:)/i.test(query)) return null
    const links = matchLinks(await find(), query)
    if (!links.length) return null
    const from = match.from + (address ? 2 : 0)
    return {
      from,
      filter: false,
      options: links.slice(0, 50).map(
        (link): Completion => ({
          label: link.title,
          apply: (view, _, from, to) => {
            const closed = view.state.sliceDoc(to, to + 1) === ')'
            const insert = address
              ? `${link.url}${closed ? '' : ')'}`
              : `[${link.title}](${link.url})`
            view.dispatch({
              changes: { from, to, insert },
              selection: { anchor: from + insert.length + (closed ? 1 : 0) },
              scrollIntoView: true,
              userEvent: 'input.complete',
            })
          },
        })
      ),
    }
  }
}

export function linkCompletion(find: () => Promise<Link[]>) {
  return [
    autocompletion({
      override: [linkSource(find)],
      icons: false,
      // The command menu hands the focus back once it’s closed, so the list
      // it opens stays till the cursor moves on
      closeOnBlur: false,
      tooltipClass: () => 'cm-links',
    }),
    theme,
  ]
}

// The list drawn as Loupe’s popovers and options are
const theme = EditorView.theme({
  '.cm-tooltip.cm-tooltip-autocomplete': {
    border: 'none',
    borderRadius: 'var(--popover-radius)',
    background: 'var(--color-overlay)',
    color: 'var(--color-ink)',
    boxShadow: 'var(--shadow-overlay)',
    padding: 'var(--option-list-padding)',
    marginTop: '0.25rem',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    fontFamily: 'var(--typeface-body)',
    maxHeight: '16rem',
    width: '20rem',
    maxWidth: 'calc(100vw - 2rem)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
    borderRadius: 'var(--option-radius)',
    padding: 'var(--option-padding-y) var(--option-padding-x)',
    lineHeight: '1.4',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    background: 'color-mix(in oklab, var(--bleed) 8%, transparent)',
    color: 'inherit',
  },
  '.cm-completionMatchedText': { textDecoration: 'none' },
})
