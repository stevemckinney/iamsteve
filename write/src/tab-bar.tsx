import {
  ArrowRightToLine,
  Bold,
  Component,
  ListBullet,
  Plus,
  Textformat,
} from '@parchment/loupe/icons'
import { Button, popover, Toolbar } from '@parchment/loupe/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { siteOf } from '../shared/kinds'
import {
  Choose,
  CodeBlockItems,
  ComponentItems,
  FormattingItems,
  ListItems,
  runCommand,
  Section,
  TextItems,
  useCommandKey,
} from './commands'
import { keyboardMotion, useKeyboardUp } from './keyboard'
import type { BarProps } from './keyboard-bar'
import { Mark, surface } from './mark'

type Tab = 'Text' | 'Formatting' | 'List' | 'Components'

// A phone’s bar, with a tab for each group of commands that opens over the
// note. It rides the keyboard while that’s up
export function TabBar({ formats, component, onEdit, ...commands }: BarProps) {
  const keyboard = useKeyboardUp()
  const components = siteOf(commands.kind).components ? 'Components' : 'Insert'
  const [open, setOpen] = useState<Tab | null>(null)
  const toggle = (tab: Tab) => () => setOpen(open === tab ? null : tab)
  const run = (key: string) => () => {
    setOpen(null)
    runCommand(key, commands)
  }
  useCommandKey(
    commands.view,
    useCallback(() => setOpen((open) => (open ? null : 'Text')), [])
  )

  // A tap anywhere else closes what’s open, and goes on to do what it does
  // there
  const bar = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      const target = event.target as Node
      if (panel.current?.contains(target) || bar.current?.contains(target))
        return
      setOpen(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null)
    }
    addEventListener('pointerdown', away, true)
    addEventListener('keydown', escape, true)
    return () => {
      removeEventListener('pointerdown', away, true)
      removeEventListener('keydown', escape, true)
    }
  }, [open])

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-40 mx-auto flex max-w-3xl flex-col justify-end gap-2 px-3 pt-[calc(env(safe-area-inset-top)+4.25rem)] transition-[padding] ${keyboardMotion} ${
        keyboard ? 'pb-2' : 'pb-[max(0.5rem,env(safe-area-inset-bottom))]'
      }`}
    >
      {open && (
        // Nothing here takes the focus, as iOS’s own menus don’t, so the
        // keyboard stays where it is
        <section
          ref={panel}
          aria-label={open === 'Components' ? components : open}
          className={popover({
            className:
              'pointer-events-auto flex max-h-96 min-h-0 w-72 max-w-full touch-pan-y animate-enter flex-col motion-reduce:animate-fade-in',
          })}
        >
          <div
            key={open}
            className="overflow-y-auto overscroll-contain p-(--option-list-padding)"
          >
            <Choose value={(key) => run(key)()}>
              {open === 'Text' && <TextItems formats={formats} />}
              {open === 'Formatting' && <FormattingItems />}
              {open === 'List' && <ListItems formats={formats} />}
              {open === 'Components' && (
                <>
                  <ComponentItems kind={commands.kind} />
                  <Section title="Code block">
                    <CodeBlockItems formats={formats} />
                  </Section>
                </>
              )}
            </Choose>
          </div>
        </section>
      )}
      <div
        ref={bar}
        className="flex touch-none items-end justify-between gap-2"
      >
        <Toolbar aria-label="Formatting" className={surface}>
          <Mark
            label="Text"
            expanded={open === 'Text'}
            onPress={toggle('Text')}
          >
            <Textformat />
          </Mark>
          <Mark
            label="Formatting"
            expanded={open === 'Formatting'}
            onPress={toggle('Formatting')}
          >
            <Bold />
          </Mark>
          <Mark
            label="List"
            expanded={open === 'List'}
            onPress={toggle('List')}
          >
            <ListBullet />
          </Mark>
          <Mark
            label={components}
            expanded={open === 'Components'}
            onPress={toggle('Components')}
          >
            {siteOf(commands.kind).components ? <Component /> : <Plus />}
          </Mark>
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
        </Toolbar>
        {/* iOS’s own bar over the keyboard has a tick that takes it down, so
            there’s no button for that here */}
        {keyboard && formats.list && (
          <Toolbar aria-label="Typing" className={surface}>
            {/* Tab and Shift-Tab, which a phone’s keyboard doesn’t have */}
            <Mark label="Outdent" onPress={run('outdent')}>
              <ArrowRightToLine className="rotate-180" />
            </Mark>
            <Mark label="Indent" onPress={run('indent')}>
              <ArrowRightToLine />
            </Mark>
          </Toolbar>
        )}
      </div>
    </div>
  )
}
