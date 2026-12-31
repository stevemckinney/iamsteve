import type { EditorView } from '@codemirror/view'
import {
  ArrowRightToLine,
  Bold,
  BubbleLeft,
  Checkmark,
  ChevronLeftForwardslashChevronRight,
  Component,
  DocImage,
  H,
  Italic,
  Link,
  ListBullet,
  Megaphone,
  NoteText,
  Person,
  QuoteOpening,
  Star,
  TextJustifyLeft,
} from '@parchment/loupe/icons'
import {
  Keyboard,
  listBoxItem,
  MenuItem,
  MenuSection,
} from '@parchment/loupe/ui'
import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { Button as AriaButton, Header } from 'react-aria-components'
import { siteOf, type Kind } from '../shared/kinds'
import { specs, type ComponentSpec } from './editor/components'
import {
  addCitation,
  codeBlock,
  insertLink,
  linkTo,
  setHeading,
  toggleBold,
  toggleCode,
  toggleItalic,
  toggleQuote,
  type Formats,
} from './editor/format'
import { languages } from './editor/languages'
import { indentLines, outdent, toggleList } from './editor/lists'
import { ListNumber } from './icons'
import { isTouch } from './keyboard'

// What can be done to a note, in the groups the phone’s tabs and the
// computer’s command menu share

const actions: Record<string, (view: EditorView) => boolean> = {
  text: setHeading(0),
  heading: setHeading(2),
  subheading: setHeading(3),
  bold: toggleBold,
  italic: toggleItalic,
  code: toggleCode,
  link: insertLink,
  'link-to': linkTo,
  quote: toggleQuote,
  citation: addCitation,
  'list-bullet': toggleList('bullet'),
  'list-number': toggleList('number'),
  indent: indentLines,
  outdent,
  ...Object.fromEntries(
    languages.map(({ id }) => [`code-${id}`, codeBlock(id)])
  ),
}

export interface Commands {
  kind: Kind
  view: EditorView | null
  onInsert: (spec: ComponentSpec) => void
  onImage: () => void
}

export function runCommand(key: string, { view, onInsert, onImage }: Commands) {
  // A component’s sheet takes the focus, rather than the note
  const spec = specs.find((spec) => key === `insert-${spec.name}`)
  if (spec) return onInsert(spec)
  if (key === 'image') return onImage()
  if (!view) return
  actions[key]?.(view)
  view.focus()
}

// ⌘/ on a keyboard
export function useCommandKey(view: EditorView | null, onPress: () => void) {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      // Not while the note’s hidden behind its publish screen
      if (!view?.dom.offsetParent) return
      if ((event.metaKey || event.ctrlKey) && event.key === '/') {
        event.preventDefault()
        onPress()
      }
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [view, onPress])
}

export function TextItems({ formats }: { formats: Formats }) {
  return (
    <>
      <Item id="text" icon={<TextJustifyLeft />} isCurrent={!formats.heading}>
        Text
      </Item>
      <Item id="heading" icon={<H />} isCurrent={formats.heading === 2}>
        Heading
      </Item>
      <Item
        id="subheading"
        icon={<H className="scale-75" />}
        isCurrent={formats.heading === 3}
      >
        Subheading
      </Item>
    </>
  )
}

export function FormattingItems() {
  return (
    <>
      <Item id="bold" icon={<Bold />} keys="⌘B">
        Bold
      </Item>
      <Item id="italic" icon={<Italic />} keys="⌘I">
        Italic
      </Item>
      <Item id="code" icon={<ChevronLeftForwardslashChevronRight />}>
        Code
      </Item>
      <Item id="link" icon={<Link />} keys="⌘K">
        Link
      </Item>
      <Item
        id="link-to"
        icon={<NoteText />}
        textValue="Internal link post note"
      >
        Internal link
      </Item>
      <Item id="quote" icon={<QuoteOpening />}>
        Quote
      </Item>
      <Item id="citation" icon={<Person />}>
        Citation
      </Item>
    </>
  )
}

export function ListItems({ formats }: { formats: Formats }) {
  return (
    <>
      <Item
        id="list-bullet"
        icon={<ListBullet />}
        isCurrent={formats.list === 'bullet'}
      >
        Bulleted list
      </Item>
      <Item
        id="list-number"
        icon={<ListNumber />}
        isCurrent={formats.list === 'number'}
        textValue="Numbered list ordered"
      >
        Numbered list
      </Item>
      {/* A phone has these by its keyboard */}
      {!isTouch && (
        <>
          <Item id="indent" icon={<ArrowRightToLine />} keys="⇥">
            Indent
          </Item>
          <Item
            id="outdent"
            icon={<ArrowRightToLine className="rotate-180" />}
            keys="⇧⇥"
          >
            Outdent
          </Item>
        </>
      )}
    </>
  )
}

export function CodeBlockItems({ formats }: { formats: Formats }) {
  return languages.map(({ id, label }) => (
    <Item
      key={id}
      id={`code-${id}`}
      textValue={`Code block ${label}`}
      isCurrent={formats.language === id}
    >
      {label}
    </Item>
  ))
}

const glyphs: Record<string, ReactNode> = {
  Icon: <Star />,
  Chat: <BubbleLeft />,
  CodeFigure: <ChevronLeftForwardslashChevronRight />,
  Tweet: <Megaphone />,
}

// An image, and each of the site’s components
export function ComponentItems({ kind }: { kind: Kind }) {
  return [
    <Item
      key="image"
      id="image"
      icon={<DocImage />}
      textValue="Insert image photo"
    >
      Image…
    </Item>,
    ...(siteOf(kind).components ? specs : []).map((spec) => (
      <Item
        key={spec.name}
        id={`insert-${spec.name}`}
        icon={glyphs[spec.name] ?? <Component />}
        textValue={`Insert ${spec.label.toLowerCase()}`}
      >
        {`${spec.label}…`}
      </Item>
    )),
  ]
}

// What a phone’s command does when it’s tapped
export const Choose = createContext<(key: string) => void>(() => {})

export function Section({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  if (isTouch)
    return (
      <div
        role="group"
        aria-label={title}
        className="not-first:mt-1.5 not-first:border-t not-first:border-bleed/8 not-first:pt-1.5"
      >
        <p aria-hidden className="px-3 pt-1 pb-0.5 text-label text-muted">
          {title}
        </p>
        {children}
      </div>
    )
  return (
    <MenuSection>
      <Header className="px-3 pt-1 pb-0.5 text-label text-muted">
        {title}
      </Header>
      {children}
    </MenuSection>
  )
}

// A command, with its icon first. One without keeps the room for it, so the
// names line up. On a computer its shortcut’s at the end, and on a phone it’s
// a button that leaves the focus, and so the keyboard, in the note
function Item({
  id,
  icon,
  keys,
  isCurrent,
  textValue,
  children,
}: {
  id: string
  icon?: ReactNode
  keys?: string
  // What the line already is
  isCurrent?: boolean
  textValue?: string
  children: string
}) {
  const choose = useContext(Choose)
  const content = (
    <>
      <span className="size-4 shrink-0 text-muted">{icon}</span>
      <span className="flex-1">{children}</span>
      {isCurrent && <Checkmark aria-label="Current" />}
    </>
  )
  if (!isTouch)
    return (
      <MenuItem id={id} textValue={textValue ?? children}>
        {content}
        {keys && <Keyboard>{keys}</Keyboard>}
      </MenuItem>
    )
  return (
    <AriaButton
      preventFocusOnPress
      onPress={() => choose(id)}
      className={listBoxItem({ className: 'min-h-11 w-full text-start' })}
    >
      {content}
    </AriaButton>
  )
}
