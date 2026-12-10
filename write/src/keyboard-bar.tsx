import type { EditorView } from '@codemirror/view'
import {
  Bold,
  ChevronLeftForwardslashChevronRight,
  Curlybraces,
  Italic,
  KeyboardChevronCompactDown,
  Link as LinkIcon,
  ListBullet,
  QuoteOpening,
} from '@parchment/loupe/icons'
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Toolbar,
} from '@parchment/loupe/ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CommandMenu, InsertMenu } from './command-menu'
import type { ComponentSpec, Found } from './editor/components'
import {
  codeBlock,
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
import {
  hideKeyboard,
  isTouch,
  keyboardMotion,
  useKeyboardUp,
} from './keyboard'

interface Props {
  view: EditorView | null
  formats: Formats
  component: Found | null
  onInsert: (spec: ComponentSpec) => void
  onImage: () => void
  onEdit: (found: Found) => void
}

// The bar floats at the foot of the note, on glass as the note’s header
// does. On a phone it keeps to the command menu and inserting, with the
// formatting in the menu, and rides the keyboard while it’s up. Its buttons
// never take focus, so the keyboard stays up
export function KeyboardBar({
  view,
  formats,
  component,
  onInsert,
  onImage,
  onEdit,
}: Props) {
  const keyboard = useKeyboardUp()
  // Where a phone’s menus open, between the note’s header and the bar
  const [menus, setMenus] = useState<HTMLDivElement | null>(null)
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

  // Every surface is 44px high, with its buttons 40px circles 2px in, as the
  // note’s header is
  const surface = `flex-nowrap! gap-0.5 rounded-full p-0.5 ${glass}`

  return (
    <>
      {isTouch && (
        <div
          ref={setMenus}
          className={`pointer-events-none absolute inset-0 z-40 mx-auto flex max-w-3xl flex-col justify-end px-3 pt-[calc(env(safe-area-inset-top)+4.25rem)] transition-[padding] ${keyboardMotion} ${
            keyboard
              ? 'pb-15'
              : 'pb-[calc(max(0.5rem,env(safe-area-inset-bottom))+3.25rem)]'
          }`}
        />
      )}
      <div
        className={`pointer-events-none absolute inset-x-0 z-40 mx-auto flex max-w-3xl items-end justify-between gap-2 px-3 ${
          isTouch
            ? `bottom-0 touch-none transition-[padding] ${keyboardMotion} ${
                keyboard
                  ? 'pb-2'
                  : 'pb-[max(0.5rem,env(safe-area-inset-bottom))]'
              }`
            : 'bottom-4 md:px-6'
        }`}
        data-keyboard-bar
      >
        <Toolbar aria-label="Formatting" className={surface}>
          <CommandMenu
            isOpen={commands}
            onOpenChange={setCommands}
            formats={formats}
            run={run}
            onInsert={onInsert}
            onImage={onImage}
            onChosen={() => (chosen.current = true)}
            onFocus={refocus}
            className={mark}
            container={menus}
          />
          {component && (
            <Button
              variant="secondary"
              size="small"
              preventFocusOnPress
              onPress={() => onEdit(component)}
              className="mx-1 shrink-0"
            >
              Edit {component.spec.label.toLowerCase()}
            </Button>
          )}
          {!isTouch && (
            <>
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
              <Mark
                label="Bold"
                pressed={formats.bold}
                onPress={run(toggleBold)}
              >
                <Bold />
              </Mark>
              <Mark
                label="Italic"
                pressed={formats.italic}
                onPress={run(toggleItalic)}
              >
                <Italic />
              </Mark>
              <Mark
                label="Link"
                pressed={formats.link}
                onPress={run(insertLink)}
              >
                <LinkIcon />
              </Mark>
              <Mark
                label="List"
                pressed={formats.list}
                onPress={run(toggleList)}
              >
                <ListBullet />
              </Mark>
              <Mark
                label="Quote"
                pressed={formats.quote}
                onPress={run(toggleQuote)}
              >
                <QuoteOpening />
              </Mark>
              <Mark
                label="Code"
                pressed={formats.code}
                onPress={run(toggleCode)}
              >
                <ChevronLeftForwardslashChevronRight />
              </Mark>
            </>
          )}
        </Toolbar>
        <Toolbar aria-label="Insert" className={surface}>
          <InsertMenu
            onInsert={onInsert}
            onImage={onImage}
            className={mark}
            container={menus}
          />
          {isTouch && keyboard && (
            <Mark label="Hide the keyboard" onPress={hideKeyboard}>
              <KeyboardChevronCompactDown />
            </Mark>
          )}
        </Toolbar>
      </div>
    </>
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
