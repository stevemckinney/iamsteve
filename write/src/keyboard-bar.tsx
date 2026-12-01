import type { EditorView } from '@codemirror/view'
import {
  ChevronDown,
  ChevronLeftForwardslashChevronRight,
  Link as LinkIcon,
  Plus,
} from '@parchment/loupe/icons'
import { Button, Separator, Toolbar } from '@parchment/loupe/ui'
import type { ReactNode } from 'react'
import type { Found } from './editor/components'
import {
  cycleHeading,
  insertLink,
  toggleBold,
  toggleCode,
  toggleItalic,
  toggleList,
  toggleQuote,
  type Formats,
} from './editor/format'
import { glass } from './glass'
import { isTouch, useKeyboardInset } from './keyboard'
import { ListBullet } from './list-icon'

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
  const run = (command: (view: EditorView) => boolean) => () => {
    if (!view) return
    command(view)
    view.focus()
  }

  // Two toolbars, as Notes has: formatting on the left, and inserting a
  // component on its own to the right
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
            : `flex-nowrap gap-0.5 rounded-full p-1 ${glass}`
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
        <Mark
          label="Heading"
          pressed={formats.heading > 0}
          onPress={run(cycleHeading)}
        >
          <span className="font-(family-name:--typeface-display) font-bold">
            H{formats.heading > 2 ? '3' : ''}
          </span>
        </Mark>
        <Mark label="Bold" pressed={formats.bold} onPress={run(toggleBold)}>
          <span className="font-bold">B</span>
        </Mark>
        <Mark
          label="Italic"
          pressed={formats.italic}
          onPress={run(toggleItalic)}
        >
          <span className="italic">I</span>
        </Mark>
        <Mark label="Link" pressed={formats.link} onPress={run(insertLink)}>
          <LinkIcon />
        </Mark>
        <Mark label="List" pressed={formats.list} onPress={run(toggleList)}>
          <ListBullet />
        </Mark>
        <Mark label="Quote" pressed={formats.quote} onPress={run(toggleQuote)}>
          <span className="text-[1.25em] leading-none">“</span>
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
            <ChevronDown />
          </Mark>
        </Toolbar>
      ) : (
        <Toolbar aria-label="Insert" className={`rounded-full p-1 ${glass}`}>
          {insert}
        </Toolbar>
      )}
    </div>
  )
}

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
      className="min-w-10 shrink-0 rounded-full aria-pressed:bg-bleed/12"
    >
      {children}
    </Button>
  )
}
