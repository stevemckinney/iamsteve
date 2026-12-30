import type { EditorView } from '@codemirror/view'
import { ChevronLeft, Ellipsis, Plus } from '@parchment/loupe/icons'
import { Alert, Button, GridList, Status } from '@parchment/loupe/ui'
import { useRef, useState, type ReactNode } from 'react'
import { Address } from '../src/address'
import type { Published } from '../src/api'
import { compare } from '../src/changes'
import { findComponent, type Found } from '../src/editor/components'
import { Editor } from '../src/editor/editor'
import { activeFormats, type Formats } from '../src/editor/format'
import { glass } from '../src/glass'
import { KeyboardBar } from '../src/keyboard-bar'
import type { Phase } from '../src/publish-flow'
import { Item, type Row as NoteRowData } from '../src/screens/notes'
import {
  Changes,
  Group,
  Progress,
  Row,
  Suggested,
} from '../src/screens/publish'
import { draft, edited, everything, live, suggestions } from './notes'

// The app’s components on their own, in each of the ways they’re drawn
function Page({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-7 p-4">{children}</main>
  )
}

export function NoteRow() {
  const row: NoteRowData = {
    id: '1',
    address: '/1',
    title: 'Hanging punctuation in a text field',
    date: '29 Nov',
    preview: 'Writing apps that hang their markup',
  }
  const rows: NoteRowData[] = [
    row,
    {
      ...row,
      title: 'A title long enough that it runs out of room on a phone',
    },
    { ...row, note: 'On this device' },
    { ...row, note: 'Changed on two devices' },
    { ...row, title: 'Untitled', preview: '' },
  ].map((each, i) => ({ ...each, id: `${i}`, address: `/${i}` }))
  return (
    <Page>
      <GridList
        aria-label="Notes"
        className="[--grid-list-item-padding-y:calc(var(--spacing)*2.5)]"
      >
        {rows.map((each) => (
          <Item key={each.id} row={each} />
        ))}
      </GridList>
    </Page>
  )
}

function useEditor(initial: string) {
  const ref = useRef<EditorView | null>(null)
  const [view, setView] = useState<EditorView | null>(null)
  const [formats, setFormats] = useState<Formats | null>(null)
  const [component, setComponent] = useState<Found | null>(null)
  const editor = (
    <Editor
      kind="note"
      initial={initial}
      viewRef={ref}
      onChange={() => {}}
      onUpdate={({ state, view }) => {
        setView(view)
        setFormats(activeFormats(state))
        setComponent(
          findComponent(state.doc.toString(), state.selection.main.head)
        )
      }}
      bottomMargin={() => 64}
      uploadImage={async () => '/icon.svg'}
      onImageProblem={() => {}}
    />
  )
  return { editor, view, formats, component }
}

export function Text() {
  return (
    <main className="mx-auto max-w-2xl p-5">
      {useEditor(everything).editor}
    </main>
  )
}

const plain: Formats = {
  bold: false,
  italic: false,
  code: false,
  link: false,
  heading: 0,
  list: null,
  quote: false,
  language: null,
}

// With a line to write in, as the bar follows where the cursor is
export function Bar() {
  const { editor, view, formats, component } = useEditor(
    'A line with **bold** in it.\n\n<Icon icon="pen" size={16} />'
  )
  return (
    <div className="relative h-dvh">
      <main className="mx-auto max-w-2xl p-5">{editor}</main>
      <KeyboardBar
        kind="note"
        view={view}
        formats={formats ?? plain}
        component={component}
        onInsert={() => {}}
        onImage={() => {}}
        onEdit={() => {}}
      />
    </div>
  )
}

export function Rows() {
  return (
    <Page>
      <Group header="Header" footer="A footer, for what the rows mean.">
        <Row>
          <Address kind="note" slug="hanging-punctuation-in-a-text-field" />
        </Row>
        <Row label="Words">
          <span className="text-muted tabular-nums">1,204</span>
        </Row>
        <Row label="Title" was={live.data.title}>
          <span className="text-end">{edited.data.title}</span>
        </Row>
      </Group>
    </Page>
  )
}

export function Suggestion() {
  const note = { title: draft.data.title, body: draft.body }
  return (
    <Page>
      <Group>
        {[
          ...suggestions,
          { ...suggestions[0], replacement: suggestions[0].original },
        ].map((item, i) => (
          <Suggested
            key={i}
            item={item}
            note={note}
            onFix={() => {}}
            onIgnore={() => {}}
            onRevise={() => {}}
          />
        ))}
      </Group>
    </Page>
  )
}

export function Phases({ result, logs }: { result: Published; logs: string }) {
  const phases: Phase[] = [
    { name: 'merging' },
    { name: 'deploying', result },
    { name: 'live', result },
    { name: 'failed', result, logs },
  ]
  return (
    <Page>
      {phases.map((phase) => (
        <Progress kind="note" key={phase.name} phase={phase} />
      ))}
    </Page>
  )
}

export function Differences() {
  return <Changes blocks={compare(live.body, edited.body)} />
}

const round = 'size-10 rounded-full'

export function Buttons() {
  return (
    <Page>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="primary" isPending>
          Pending
        </Button>
        <Button variant="primary" isDisabled>
          Disabled
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" shape="full" aria-label="New note">
          <Plus />
        </Button>
        {[ChevronLeft, Ellipsis].map((Icon, i) => (
          <div key={i} className={`rounded-full p-0.5 ${glass}`}>
            <Button variant="ghost" aria-label="On glass" className={round}>
              <Icon />
            </Button>
          </div>
        ))}
        <Status variant="badge">Offline</Status>
      </div>
      <Button
        variant="primary"
        shape="full"
        className="h-12 w-full rounded-full text-body"
      >
        Publish
      </Button>
    </Page>
  )
}

export function Alerts() {
  return (
    <Page>
      <Alert
        tone="warning"
        title="Your sign-in has run out"
        actions={
          <Button variant="secondary" size="small">
            Sign in again
          </Button>
        }
      >
        What you’ve written is kept on this device.
      </Alert>
      <Alert tone="danger" title="Couldn’t save to GitHub" onDismiss={() => {}}>
        GitHub isn’t answering. It’s kept on this device.
      </Alert>
      <Alert tone="danger">Line 12 would stop the site building.</Alert>
    </Page>
  )
}
