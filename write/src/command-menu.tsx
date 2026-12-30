import { Command, Component } from '@parchment/loupe/icons'
import { Button, Popover, SearchField } from '@parchment/loupe/ui'
import type { ReactNode } from 'react'
import { siteOf, type Kind } from '../shared/kinds'
import {
  Autocomplete,
  Dialog,
  DialogTrigger,
  Menu,
  useFilter,
} from 'react-aria-components'
import {
  CodeBlockItems,
  ComponentItems,
  FormattingItems,
  ListItems,
  Section,
  TextItems,
} from './commands'
import type { Formats } from './editor/format'

// Everything the bar does and more, as iA Writer’s command menu has it.
// Typing finds a command, such as “css” for a CSS block
export function CommandMenu({
  kind,
  isOpen,
  onOpenChange,
  formats,
  onAction,
  onFocus,
  className,
}: {
  kind: Kind
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  formats: Formats
  onAction: (key: string) => void
  // As the menu closes it gives the focus back to its button
  onFocus: () => void
  className: string
}) {
  return (
    <SearchMenu
      label="Commands"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      onAction={onAction}
      button={
        <Button
          variant="ghost"
          aria-label="All commands"
          preventFocusOnPress
          onFocus={onFocus}
          className={className}
        >
          <Command />
        </Button>
      }
    >
      <Section title="Text">
        <TextItems formats={formats} />
      </Section>
      <Section title="Formatting">
        <FormattingItems />
      </Section>
      <Section title="List">
        <ListItems formats={formats} />
      </Section>
      <Section title={siteOf(kind).components ? 'Components' : 'Insert'}>
        <ComponentItems kind={kind} />
      </Section>
      <Section title="Code block">
        <CodeBlockItems formats={formats} />
      </Section>
    </SearchMenu>
  )
}

// The site’s components, each opening the sheet to set it up
export function ComponentMenu({
  kind,
  onAction,
  className,
}: {
  kind: Kind
  onAction: (key: string) => void
  className: string
}) {
  return (
    <SearchMenu
      label="Components"
      onAction={onAction}
      button={
        <Button
          variant="ghost"
          aria-label="Components"
          preventFocusOnPress
          className={className}
        >
          <Component />
        </Button>
      }
    >
      <ComponentItems kind={kind} />
    </SearchMenu>
  )
}

interface SearchMenuProps {
  label: string
  button: ReactNode
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onAction: (key: string) => void
  children: ReactNode
}

// A menu over the note, above its button in the bar, with its search field
// at its foot by the bar. It keeps to 24rem, and to the room between the
// bar and the status bar, so it scrolls rather than running under either
function SearchMenu({
  label,
  button,
  isOpen,
  onOpenChange,
  onAction,
  children,
}: SearchMenuProps) {
  const { contains } = useFilter({ sensitivity: 'base' })

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
      {button}
      <Popover
        placement="top start"
        maxHeight={384}
        className="mt-[env(safe-area-inset-top)] w-72 max-w-[calc(100vw-1rem)]"
      >
        <Dialog
          aria-label={label}
          className="flex max-h-[inherit] flex-col outline-0"
        >
          {({ close }) => (
            <Autocomplete filter={contains}>
              <Menu
                aria-label={label}
                onAction={(key) => {
                  close()
                  onAction(String(key))
                }}
                renderEmptyState={() => (
                  <p className="px-3 py-2 text-label text-muted">
                    Nothing by that name
                  </p>
                )}
                className="min-h-0 flex-1 overflow-auto p-(--option-list-padding) outline-0"
              >
                {children}
              </Menu>
              <div className="border-t border-bleed/8 p-2">
                <SearchField
                  aria-label={`Search ${label.toLowerCase()}`}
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
