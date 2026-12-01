import type { EditorView } from '@codemirror/view'
import {
  ArrowRightToLine,
  Bold,
  ChevronLeftForwardslashChevronRight,
  Curlybraces,
  Italic,
  KeyboardChevronCompactDown,
  Link as LinkIcon,
  ListBullet,
  Plus,
  QuoteOpening,
} from '@parchment/loupe/icons'
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Separator,
  Toolbar,
} from '@parchment/loupe/ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CommandMenu } from './command-menu'
import type { Found } from './editor/components'
import {
  codeBlock,
  indent,
  insertLink,
  setHeading,
  toggleBold,
  toggleCode,
  toggleItalic,
  toggleList,
  toggleQuote,
  type Formats,
} from './editor/format'
import { languages } from './editor/languages'
import { glass } from './glass'
import { isTouch, useKeyboardInset } from './keyboard'

interface Props {
  view: EditorView | null
  formats: Formats
  component: Found | null
  onInsert: () => void
  onEdit: (found: Found) => void
}

// The bar sits on the keyboard on a phone, as iA Writer’s does, and floats at
// the foot of the window on a computer. Its buttons never take focus, so the
// keyboard stays up
export function KeyboardBar({
  view,
  formats,
  component,
  onInsert,
  onEdit,
}: Props) {
  const inset = useKeyboardInset()
  // The menu gives focus back to its button as it closes, after a level is
  // chosen, so the button passes it on to the note, which keeps the keyboard up
  const chosen = useRef(false)
  const refocus = () => {
    if (!chosen.current) return
    chosen.current = false
    view?.focus()
  }
  const run = (command: (view: EditorView) => boolean) => () => {
    if (!view) return
    command(view)
    view.focus()
  }

  // ⌘/ opens the command menu on a computer, as the button does
  const [commands, setCommands] = useState(false)
  useEffect(() => {
    const open = (event: KeyboardEvent) => {
      // Not while the note’s hidden behind its publish screen
      if (!view?.dom.offsetParent) return
      if ((event.metaKey || event.ctrlKey) && event.key === '/') {
        event.preventDefault()
        setCommands((open) => !open)
      }
    }
    addEventListener('keydown', open)
    return () => removeEventListener('keydown', open)
  }, [view])

  // Two toolbars, as Notes has: formatting on the left, and inserting a
  // component on its own to the right. Every surface is 44px high, with its
  // buttons 40px circles 2px in, as the note’s header is, so a lone button
  // is a 44px circle like the back button
  const insert = (
    <Mark label="Insert a component" onPress={onInsert}>
      <Plus />
    </Mark>
  )

  return (
    <div
      className={
        isTouch
          ? 'fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 border-t border-bleed/8 bg-overlay px-2 pt-1 pb-[calc(0.25rem+var(--safe-bottom))]'
          : 'pointer-events-none fixed inset-x-0 bottom-4 z-40 mx-auto flex max-w-3xl items-end justify-between gap-2 px-3 md:px-6'
      }
      style={
        isTouch
          ? ({
              translate: `0 ${-inset}px`,
              '--safe-bottom': inset ? '0px' : 'env(safe-area-inset-bottom)',
            } as React.CSSProperties)
          : undefined
      }
      data-keyboard-bar
    >
      <Toolbar
        aria-label="Formatting"
        className={
          isTouch
            ? 'min-w-0 flex-1 flex-nowrap gap-0.5 overflow-x-auto [scrollbar-width:none]'
            : `flex-nowrap gap-0.5 rounded-full p-0.5 ${glass}`
        }
      >
        {component && (
          <Button
            variant="secondary"
            size="small"
            preventFocusOnPress
            onPress={() => onEdit(component)}
            className="me-1 shrink-0"
          >
            Edit {component.spec.label.toLowerCase()}
          </Button>
        )}
        <CommandMenu
          isOpen={commands}
          onOpenChange={setCommands}
          formats={formats}
          run={run}
          onInsert={onInsert}
          onChosen={() => (chosen.current = true)}
          onFocus={refocus}
          className={mark}
        />
        {/* Keys the phone’s keyboard hides, for writing about code */}
        {isTouch && (
          <>
            <Mark label="Tab" onPress={run(indent)}>
              <ArrowRightToLine />
            </Mark>
            <Mark
              label="Backtick"
              onPress={run((view) => {
                view.dispatch(view.state.replaceSelection('`'))
                return true
              })}
            >
              <span className="font-(family-name:--typeface-mono) text-body">
                `
              </span>
            </Mark>
          </>
        )}
        <MenuTrigger>
          <Button
            variant="ghost"
            aria-label="Code block"
            preventFocusOnPress
            onFocus={refocus}
            className={`${mark} ${
              formats.language !== null ? 'bg-bleed/12' : ''
            }`}
          >
            <Curlybraces />
          </Button>
          <Menu
            placement="top start"
            selectionMode="single"
            selectedKeys={formats.language ? [formats.language] : []}
            onAction={(key) => {
              chosen.current = true
              run(codeBlock(String(key)))()
            }}
            className="max-h-80"
          >
            {languages.map(({ id, label }) => (
              <MenuItem key={id} id={id}>
                {label}
              </MenuItem>
            ))}
          </Menu>
        </MenuTrigger>
        {isTouch && (
          <Separator
            orientation="vertical"
            className="mx-1 h-5 shrink-0 self-center"
          />
        )}
        <MenuTrigger>
          <Button
            variant="ghost"
            aria-label="Heading"
            preventFocusOnPress
            onFocus={refocus}
            className={`${mark} ${formats.heading ? 'bg-bleed/12' : ''}`}
          >
            <span className="font-(family-name:--typeface-display) font-bold">
              H
            </span>
          </Button>
          <Menu
            placement="top start"
            selectionMode="single"
            selectedKeys={[String(formats.heading)]}
            onAction={(key) => {
              chosen.current = true
              run(setHeading(Number(key)))()
            }}
          >
            <MenuItem id="0">Text</MenuItem>
            <MenuItem id="2">Heading</MenuItem>
            <MenuItem id="3">Subheading</MenuItem>
          </Menu>
        </MenuTrigger>
        <Mark label="Bold" pressed={formats.bold} onPress={run(toggleBold)}>
          <Bold />
        </Mark>
        <Mark
          label="Italic"
          pressed={formats.italic}
          onPress={run(toggleItalic)}
        >
          <Italic />
        </Mark>
        <Mark label="Link" pressed={formats.link} onPress={run(insertLink)}>
          <LinkIcon />
        </Mark>
        <Mark label="List" pressed={formats.list} onPress={run(toggleList)}>
          <ListBullet />
        </Mark>
        <Mark label="Quote" pressed={formats.quote} onPress={run(toggleQuote)}>
          <QuoteOpening />
        </Mark>
        <Mark label="Code" pressed={formats.code} onPress={run(toggleCode)}>
          <ChevronLeftForwardslashChevronRight />
        </Mark>
      </Toolbar>
      {isTouch ? (
        <Toolbar aria-label="Insert" className="shrink-0 gap-0.5">
          <Separator orientation="vertical" className="mx-1 h-5 self-center" />
          {insert}
          <Mark
            label="Hide the keyboard"
            onPress={() => view?.contentDOM.blur()}
          >
            <KeyboardChevronCompactDown />
          </Mark>
        </Toolbar>
      ) : (
        <Toolbar aria-label="Insert" className={`rounded-full p-0.5 ${glass}`}>
          {insert}
        </Toolbar>
      )}
    </div>
  )
}

// A 40px circle, as the note header’s buttons are
const mark = 'size-10 shrink-0 rounded-full px-0'

function Mark({
  label,
  pressed,
  onPress,
  children,
}: {
  label: string
  pressed?: boolean
  onPress: () => void
  children: ReactNode
}) {
  return (
    <Button
      variant="ghost"
      aria-label={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      preventFocusOnPress
      onPress={onPress}
      className={`${mark} aria-pressed:bg-bleed/12`}
    >
      {children}
    </Button>
  )
}
