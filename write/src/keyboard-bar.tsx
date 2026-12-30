import type { EditorView } from '@codemirror/view'
import {
  Bold,
  ChevronLeftForwardslashChevronRight,
  Curlybraces,
  DocImage,
  Italic,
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
import { useCallback, useRef, useState } from 'react'
import { siteOf } from '../shared/kinds'
import { CommandMenu, ComponentMenu } from './command-menu'
import { runCommand, useCommandKey, type Commands } from './commands'
import type { Found } from './editor/components'
import {
  codeBlock,
  insertLink,
  setHeading,
  toggleBold,
  toggleCode,
  toggleItalic,
  toggleQuote,
  type Formats,
} from './editor/format'
import { languages } from './editor/languages'
import { toggleList, type ListKind } from './editor/lists'
import { isTouch } from './keyboard'
import { Mark, mark, surface } from './mark'
import { TabBar } from './tab-bar'

export interface BarProps extends Commands {
  formats: Formats
  component: Found | null
  onEdit: (found: Found) => void
}

// The bar at the foot of the note, on glass as the note’s header is. Its
// buttons never take focus, so on a phone the keyboard stays up
export function KeyboardBar(props: BarProps) {
  return isTouch ? <TabBar {...props} /> : <FormatBar {...props} />
}

// A computer’s, with the room for each format
function FormatBar({ formats, component, onEdit, ...commands }: BarProps) {
  const { kind, view, onImage } = commands
  // A menu gives focus back to its button as it closes, after a command is
  // chosen, so the button passes it on to the note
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

  const [isOpen, setOpen] = useState(false)
  useCommandKey(
    view,
    useCallback(() => setOpen((open) => !open), [])
  )

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-40 mx-auto flex max-w-3xl px-3 md:px-6">
      <Toolbar aria-label="Formatting" className={surface}>
        <CommandMenu
          kind={kind}
          isOpen={isOpen}
          onOpenChange={setOpen}
          formats={formats}
          onAction={(key) => {
            // A component’s sheet takes the focus, rather than the note
            chosen.current = !key.startsWith('insert-') && key !== 'image'
            runCommand(key, commands)
          }}
          onFocus={refocus}
          className={mark}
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
        <MenuTrigger>
          <Button
            variant="ghost"
            aria-label="List"
            preventFocusOnPress
            onFocus={refocus}
            className={`${mark} ${formats.list ? 'bg-bleed/12' : ''}`}
          >
            <ListBullet />
          </Button>
          <Menu
            placement="top start"
            selectionMode="single"
            selectedKeys={formats.list ? [formats.list] : []}
            onAction={(key) => {
              chosen.current = true
              run(toggleList(key as ListKind))()
            }}
          >
            <MenuItem id="bullet">Bulleted list</MenuItem>
            <MenuItem id="number">Numbered list</MenuItem>
          </Menu>
        </MenuTrigger>
        <Mark label="Quote" pressed={formats.quote} onPress={run(toggleQuote)}>
          <QuoteOpening />
        </Mark>
        <Mark label="Code" pressed={formats.code} onPress={run(toggleCode)}>
          <ChevronLeftForwardslashChevronRight />
        </Mark>
        {siteOf(kind).components ? (
          <ComponentMenu
            kind={kind}
            onAction={(key) => runCommand(key, commands)}
            className={mark}
          />
        ) : (
          <Mark label="Image" onPress={onImage}>
            <DocImage />
          </Mark>
        )}
      </Toolbar>
    </div>
  )
}
