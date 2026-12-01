import type { EditorView } from '@codemirror/view'
import { Command } from '@parchment/loupe/icons'
import {
  Button,
  MenuItem,
  MenuSection,
  Popover,
  SearchField,
} from '@parchment/loupe/ui'
import type { ReactNode } from 'react'
import {
  Autocomplete,
  Dialog,
  DialogTrigger,
  Header,
  Menu,
  useFilter,
} from 'react-aria-components'
import {
  codeBlock,
  indent,
  insertLink,
  outdent,
  setHeading,
  toggleBold,
  toggleCode,
  toggleItalic,
  toggleList,
  toggleQuote,
  type Formats,
} from './editor/format'
import { languages } from './editor/languages'

type Run = (command: (view: EditorView) => boolean) => () => void

interface Props {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  formats: Formats
  run: Run
  onInsert: () => void
  // Set as a command runs, for the menu’s button to hand focus back to the
  // note when the menu returns it there
  onChosen: () => void
  className: string
  onFocus: () => void
}

// Everything the bar does and more, as iA Writer’s command menu has it. Its
// search field sits at its foot, by the bar, and takes the focus as it opens, so on a phone the keyboard stays
// up, and typing finds a command, such as “css” for a CSS block
export function CommandMenu({
  isOpen,
  onOpenChange,
  formats,
  run,
  onInsert,
  onChosen,
  className,
  onFocus,
}: Props) {
  const { contains } = useFilter({ sensitivity: 'base' })
  const actions: Record<string, () => void> = {
    text: run(setHeading(0)),
    heading: run(setHeading(2)),
    subheading: run(setHeading(3)),
    bold: run(toggleBold),
    italic: run(toggleItalic),
    code: run(toggleCode),
    link: run(insertLink),
    list: run(toggleList),
    quote: run(toggleQuote),
    indent: run(indent),
    outdent: run(outdent),
    insert: onInsert,
    ...Object.fromEntries(
      languages.map(({ id }) => [`code-${id}`, run(codeBlock(id))])
    ),
  }

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
      <Button
        variant="ghost"
        aria-label="All commands"
        preventFocusOnPress
        onFocus={onFocus}
        className={className}
      >
        <Command />
      </Button>
      <Popover placement="top start" className="w-72 max-w-[calc(100vw-1rem)]">
        <Dialog
          aria-label="Commands"
          className="flex max-h-[inherit] flex-col outline-0"
        >
          {({ close }) => (
            <Autocomplete filter={contains}>
              <Menu
                aria-label="Commands"
                onAction={(key) => {
                  onChosen()
                  close()
                  actions[String(key)]?.()
                }}
                renderEmptyState={() => (
                  <p className="px-3 py-2 text-label text-muted">
                    Nothing by that name
                  </p>
                )}
                className="min-h-0 flex-1 overflow-auto p-(--option-list-padding) outline-0"
              >
                <Section title="Text">
                  <Item id="text" keys={formats.heading ? undefined : '✓'}>
                    Text
                  </Item>
                  <Item id="heading" keys={formats.heading === 2 ? '✓' : '##'}>
                    Heading
                  </Item>
                  <Item
                    id="subheading"
                    keys={formats.heading === 3 ? '✓' : '###'}
                  >
                    Subheading
                  </Item>
                </Section>
                <Section title="Format">
                  <Item id="bold" keys="⌘B">
                    Bold
                  </Item>
                  <Item id="italic" keys="⌘I">
                    Italic
                  </Item>
                  <Item id="code" keys="`">
                    Code
                  </Item>
                  <Item id="link" keys="⌘K">
                    Link
                  </Item>
                </Section>
                <Section title="Lines">
                  <Item id="list" keys="-">
                    List
                  </Item>
                  <Item id="quote" keys=">">
                    Quote
                  </Item>
                  <Item id="indent" keys="⇥">
                    Indent
                  </Item>
                  <Item id="outdent" keys="⇧⇥">
                    Outdent
                  </Item>
                </Section>
                <Section title="Code block">
                  {languages.map(({ id, label }) => (
                    <Item
                      key={id}
                      id={`code-${id}`}
                      textValue={`Code block ${label}`}
                      keys={formats.language === id ? '✓' : undefined}
                    >
                      {label}
                    </Item>
                  ))}
                </Section>
                <Section title="Insert">
                  <Item id="insert" textValue="Insert a component">
                    A component…
                  </Item>
                </Section>
              </Menu>
              <div className="border-t border-bleed/8 p-2">
                <SearchField
                  aria-label="Search commands"
                  placeholder="Search"
                  autoFocus
                />
              </div>
            </Autocomplete>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <MenuSection>
      <Header className="px-3 pt-1 pb-0.5 text-label text-muted">
        {title}
      </Header>
      {children}
    </MenuSection>
  )
}

// A command, with what it’s typed as or its shortcut at the end
function Item({
  id,
  keys,
  textValue,
  children,
}: {
  id: string
  keys?: string
  textValue?: string
  children: string
}) {
  return (
    <MenuItem id={id} textValue={textValue ?? children}>
      <span className="flex flex-1 items-center justify-between gap-4">
        {children}
        {keys && (
          <kbd className="font-(family-name:--typeface-mono) text-label text-muted">
            {keys}
          </kbd>
        )}
      </span>
    </MenuItem>
  )
}
