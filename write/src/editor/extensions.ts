import { history, historyKeymap, defaultKeymap } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  HighlightStyle,
  syntaxHighlighting,
  syntaxTree,
} from '@codemirror/language'
import { Prec, type Extension, type Range } from '@codemirror/state'
import {
  Decoration,
  EditorView,
  ViewPlugin,
  keymap,
  tooltips,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view'
import { tags as t } from '@lezer/highlight'
import type { Link } from '../../shared/types'
import { isTouch } from '../keyboard'
import {
  endBlock,
  indent,
  insertLink,
  insertParagraph,
  toggleBold,
  toggleItalic,
} from './format'
import { imageUploads, type Images } from './images'
import { linkCompletion } from './links'
import { outdent } from './lists'
import { smartQuotes } from './quotes'
import { spacing } from './spacing'

// Markdown drawn as iA Writer draws it: the marks stay, quieter than the words
const style = HighlightStyle.define([
  {
    tag: [
      t.heading2,
      t.heading3,
      t.heading4,
      t.heading5,
      t.heading6,
      t.heading1,
    ],
    fontWeight: '700',
  },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  {
    tag: t.link,
    textDecoration: 'underline 1px',
    textUnderlineOffset: '0.2em',
  },
  {
    tag: [t.url, t.processingInstruction, t.labelName, t.contentSeparator],
    color: 'var(--color-muted)',
    fontWeight: '400',
    fontStyle: 'normal',
    textDecoration: 'none',
  },
  { tag: t.monospace, fontFamily: 'var(--typeface-mono)', fontSize: '0.875em' },
  { tag: [t.angleBracket, t.tagName], color: 'var(--color-code-tag)' },
  { tag: t.attributeName, color: 'var(--color-code-attribute)' },
  { tag: t.attributeValue, color: 'var(--color-code-string)' },
])

// A colour as an image, which can start below the room above a block
const fill = (colour: string) => `linear-gradient(${colour}, ${colour})`

const theme = EditorView.theme({
  '&': { color: 'var(--color-ink)', fontSize: 'inherit' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'var(--typeface-body)',
    lineHeight: '1.6',
    overflow: 'visible',
  },
  // Room under the last line, so it can be written on above the keyboard
  '.cm-content': { padding: '0 0 45vh', caretColor: 'var(--color-ink)' },
  // The room above a block, which spacing.ts sets as a note on the site
  // has it
  '.cm-line': { padding: '0', paddingTop: 'var(--cm-space, 0)' },
  // The blank line between two blocks, which takes no room of its own
  '.cm-blank': { lineHeight: '0' },
  '.cm-heading-2': {
    fontFamily: 'var(--typeface-display)',
    fontSize: '1.3em',
    lineHeight: '1.3',
  },
  '.cm-heading-3': {
    fontFamily: 'var(--typeface-display)',
    fontSize: '1.12em',
    lineHeight: '1.35',
  },
  // A quote’s rule and code’s tint start below the room above them
  '.cm-quote': {
    background: `${fill(
      'color-mix(in oklab, var(--color-ink) 20%, transparent)'
    )} 0 var(--cm-space, 0) / 2px 100% no-repeat`,
    paddingInlineStart: 'calc(0.875rem + 2px) !important',
  },
  '.cm-fence, .cm-component': {
    fontFamily: 'var(--typeface-mono)',
    fontSize: '0.8125em',
    lineHeight: '1.7',
    background: `${fill(
      'color-mix(in oklab, var(--bleed) 4%, transparent)'
    )} 0 var(--cm-space, 0) / 100% 100% no-repeat`,
    paddingInline: '0.75rem !important',
  },
  '.cm-component': { color: 'var(--color-muted)' },
  '.cm-image': {
    display: 'block',
    maxWidth: '100%',
    maxHeight: '32rem',
    marginTop: '0.5rem',
    borderRadius: '0.5rem',
  },
  '.cm-image-pending': { color: 'var(--color-muted)' },
  '.cm-tag': {
    fontFamily: 'var(--typeface-mono)',
    fontSize: '0.8125em',
    borderRadius: '4px',
    backgroundColor: 'color-mix(in oklab, var(--bleed) 8%, transparent)',
    padding: '0.1em 0.25em',
  },
})

const lineClasses: Record<string, string> = {
  ATXHeading2: 'cm-heading-2',
  ATXHeading3: 'cm-heading-3',
  Blockquote: 'cm-quote',
  FencedCode: 'cm-fence',
  HTMLBlock: 'cm-component',
}

// Lines take the look of the block they’re in, such as a quote’s rule down
// its side, and a component in a line of text reads as one piece
function blocks(view: EditorView): DecorationSet {
  const ranges: Range<Decoration>[] = []
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter: (node) => {
        if (node.name === 'HTMLTag') {
          ranges.push(
            Decoration.mark({ class: 'cm-tag' }).range(node.from, node.to)
          )
          return
        }
        const className = lineClasses[node.name]
        if (!className) return
        const last = view.state.doc.lineAt(node.to).number
        for (
          let number = view.state.doc.lineAt(node.from).number;
          number <= last;
          number++
        ) {
          ranges.push(
            Decoration.line({ class: className }).range(
              view.state.doc.line(number).from
            )
          )
        }
      },
    })
  }
  return Decoration.set(ranges, true)
}

const blockLines = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = blocks(view)
    }
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = blocks(update.view)
      }
    }
  },
  { decorations: (plugin) => plugin.decorations }
)

// Where the keyboard shrinks the page rather than sliding over it, the line
// being written can be left under it till the next key. The note’s frame
// says the window’s resized once it’s caught up, which brings the line up
const keepCaret = ViewPlugin.define((view) => {
  const reveal = () => {
    if (!isTouch || !view.hasFocus) return
    view.dispatch({
      effects: EditorView.scrollIntoView(view.state.selection.main.head),
    })
  }
  addEventListener('resize', reveal)
  return { destroy: () => removeEventListener('resize', reveal) }
})

// A link pasted over words links them
const pasteLinks = EditorView.domEventHandlers({
  paste(event, view) {
    const url = event.clipboardData?.getData('text/plain').trim() ?? ''
    const { from, to, empty } = view.state.selection.main
    if (empty || !/^https?:\/\/\S+$/.test(url)) return false
    event.preventDefault()
    view.dispatch({
      changes: {
        from,
        to,
        insert: `[${view.state.sliceDoc(from, to)}](${url})`,
      },
      userEvent: 'input.paste',
    })
    return true
  },
})

export interface Handlers {
  onChange: (text: string) => void
  onUpdate: (update: ViewUpdate) => void
  // Space the bar takes over the foot of the note, so the line being written
  // stays above it
  bottomMargin: () => number
  // The site’s posts and notes, for a link to one
  findLinks: () => Promise<Link[]>
  images: Images
}

export function createExtensions(handlers: Handlers): Extension[] {
  return [
    history(),
    markdown({ base: markdownLanguage }),
    // Ahead of Return’s own keymap, so Return takes the chosen link
    linkCompletion(handlers.findLinks),
    // A list of links keeps clear of the bar, the header and the keyboard
    tooltips({
      tooltipSpace: () => {
        const viewport = window.visualViewport
        const top = viewport?.offsetTop ?? 0
        const width = viewport?.width ?? innerWidth
        const height = viewport?.height ?? innerHeight
        return {
          top: top + 72,
          left: 12,
          right: width - 12,
          bottom: top + height - handlers.bottomMargin(),
        }
      },
    }),
    Prec.highest(
      keymap.of([
        { key: 'Enter', run: endBlock },
        { key: 'Enter', run: insertParagraph },
      ])
    ),
    keymap.of([
      { key: 'Mod-b', run: toggleBold },
      { key: 'Mod-i', run: toggleItalic },
      { key: 'Mod-k', run: insertLink },
      // Tab indents, as in iA Writer. Escape then Tab still moves on, as
      // CodeMirror leaves a way out for the keyboard
      { key: 'Tab', run: indent, shift: outdent },
      // ⌘/ opens the command menu, rather than commenting out the line too
      ...defaultKeymap.filter(({ key }) => key !== 'Mod-/'),
      ...historyKeymap,
    ]),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({
      'aria-label': 'Note',
      autocapitalize: 'sentences',
      autocorrect: 'on',
      spellcheck: 'true',
    }),
    EditorView.scrollMargins.of(() => ({
      bottom: handlers.bottomMargin(),
      top: 72,
    })),
    syntaxHighlighting(style),
    theme,
    blockLines,
    keepCaret,
    spacing,
    smartQuotes,
    pasteLinks,
    imageUploads(handlers.images),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) handlers.onChange(update.state.doc.toString())
      if (update.docChanged || update.selectionSet || update.focusChanged)
        handlers.onUpdate(update)
    }),
  ]
}
