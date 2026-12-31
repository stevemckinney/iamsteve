import type { ComponentProps, ReactNode } from 'react'
import { useState } from 'react'
import { Drawer } from '@parchment/loupe/ui'
import type { Note, NoteInput } from '../shared/types'
import { ApiError, type Published } from '../src/api'
import { specs, type Found } from '../src/editor/components'
import { DetailsSheet } from '../src/details-sheet'
import { InsertSheet } from '../src/insert-sheet'
import type { Local } from '../src/local'
import type { Phase } from '../src/publish-flow'
import { Moved } from '../src/moved'
import { UnpublishSteps } from '../src/publish-sheet'
import { parseRoute, addressOf } from '../src/routes'
import { NoteScreen } from '../src/screens/note'
import { Notes } from '../src/screens/notes'
import { PublishScreen } from '../src/screens/publish'
import { postSlug } from '../shared/details'
import { kindOf, kinds } from '../shared/kinds'
import { slugify } from '../shared/slug'
import * as components from './components'
import {
  copy,
  draft,
  edited,
  guide,
  guides,
  links,
  list,
  live,
  livePost,
  post,
  started,
  suggestions,
} from './notes'

// What the Worker answers, by method and path. A function is given what was
// sent, and an answer left out never comes
export type Answers = Record<string, unknown>

const fail = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), { status })

export interface Step {
  id: string
  name: string
  render: () => ReactNode
  // What the Worker answers here, over the usual
  answers?: Answers
  // Copies kept on this device
  copies?: Local[]
  offline?: boolean
  // Where it’s only on one of them
  view?: 'phone' | 'computer'
  // A phone with its keyboard up
  keyboard?: boolean
  // The words the cursor’s after
  cursor?: string
  // Buttons pressed once it’s up, by name, for what only opens that way
  press?: string[]
  // A component takes the room it needs, where a screen takes the device’s
  height?: number
}

export const answers: Answers = {
  'GET /notes': list,
  'GET /notes?site=parchment': guides,
  'GET /posts': [livePost],
  'GET /posts/0176-hanging-punctuation.md': livePost,
  'GET /links': links,
  'PUT /drafts': (input: NoteInput): Note => ({
    path:
      input.path ??
      `${kinds[input.kind ?? 'note'].files.drafts}/${
        input.kind === 'post' ? '0179-' : ''
      }${slugify(input.data.title)}.md`,
    branch: 'drafts',
    sha: crypto.randomUUID(),
    data: input.data,
    body: input.body,
  }),
  'POST /proofread': { suggestions },
  'POST /proofread/ask': (input: { suggestion: { replacement: string } }) => ({
    answer:
      'It’s the usual British spelling, and the only one the dictionaries list.',
    replacement: input.suggestion.replacement,
  }),
}

const note = (address: string) => {
  const route = parseRoute(address)
  return route.name === 'note' ? <NoteScreen route={route} /> : null
}
const draftScreen = () => note(addressOf(draft))
const postScreen = () => note(addressOf(post))
const guideScreen = () => note(addressOf(guide))
const liveScreen = () => note(addressOf(live))

const result: Published = {
  url: 'https://iamsteve.me/notes/hanging-punctuation-in-a-text-field',
  commit: 'e1',
  pr: { number: 400, url: 'https://github.com/stevemckinney/iamsteve/pulls' },
  note: draft,
}
const logs = 'https://vercel.com'
const broken = new ApiError(502, 'GitHub isn’t answering. Try again shortly.')

// The publish screen, with a note that takes Claude’s fixes as the app’s does
function Publish({
  from = draft,
  ...props
}: { from?: Note } & Partial<ComponentProps<typeof PublishScreen>>) {
  const [fields, setFields] = useState({
    title: from.data.title,
    summary: from.data.summary ?? '',
    body: from.body,
  })
  const isLive = from.branch === 'main'
  return (
    <PublishScreen
      view="publish"
      kind={kindOf(from.path)}
      details={{ ...from.data, summary: fields.summary }}
      mode={isLive ? 'update' : 'publish'}
      slug={postSlug({ ...from.data, title: fields.title })}
      liveSlug={isLive ? 'a-button-is-a-promise' : null}
      live={isLive ? live : null}
      phase={{ name: 'ready' }}
      online
      onPublish={() => {}}
      onDetails={() => {}}
      onFix={({ field, original, replacement }) =>
        setFields({
          ...fields,
          [field]: fields[field].replace(original, () => replacement),
        })
      }
      onBack={() => {}}
      onChanges={() => {}}
      onDone={() => {}}
      title={fields.title}
      body={fields.body}
      {...props}
    />
  )
}

const publish = (phase: Phase) => () => <Publish phase={phase} />

const unpublish = (phase: Phase) => () =>
  (
    <Drawer isOpen position="bottom" aria-label="Unpublish">
      <UnpublishSteps
        kind="note"
        title={live.data.title}
        phase={phase}
        onStart={() => {}}
        onClose={() => {}}
      />
    </Drawer>
  )

const insert =
  (name: string, editing: Found | null = null) =>
  () =>
    (
      <InsertSheet
        isOpen
        onOpenChange={() => {}}
        spec={specs.find((spec) => spec.name === name)!}
        editing={editing}
        onSubmit={() => {}}
      />
    )

export const groups: { name: string; steps: Step[] }[] = [
  {
    name: 'Notes',
    steps: [
      {
        id: 'notes',
        name: 'Drafts and published',
        render: () => <Notes kind="note" />,
      },
      {
        id: 'notes-copies',
        name: 'Edits not on GitHub',
        copies: [started, copy(draft, 'older'), copy(live)],
        render: () => <Notes kind="note" />,
      },
      {
        id: 'notes-empty',
        name: 'Empty',
        answers: { 'GET /notes': { drafts: [], live: [] } },
        render: () => <Notes kind="note" />,
      },
      {
        id: 'notes-loading',
        name: 'Loading',
        answers: { 'GET /notes': undefined },
        render: () => <Notes kind="note" />,
      },
      {
        id: 'notes-offline',
        name: 'Offline',
        offline: true,
        copies: [started],
        render: () => <Notes kind="note" />,
      },
      {
        id: 'notes-signed-out',
        name: 'Signed out',
        answers: { 'GET /notes': fail(401, 'Signed out') },
        render: () => <Notes kind="note" />,
      },
      {
        id: 'notes-failed',
        name: 'Couldn’t load',
        answers: { 'GET /notes': fail(502, 'GitHub isn’t answering') },
        render: () => <Notes kind="note" />,
      },
      {
        id: 'moved',
        name: 'At its old address',
        render: () => <Moved ready />,
      },
    ],
  },
  {
    name: 'Blog',
    steps: [
      {
        id: 'blog',
        name: 'Drafts and live',
        render: () => <Notes kind="post" />,
      },
      {
        id: 'blog-loading',
        name: 'Loading',
        answers: { 'GET /notes': undefined, 'GET /posts': undefined },
        render: () => <Notes kind="post" />,
      },
      {
        id: 'blog-failed',
        name: 'Couldn’t load',
        answers: { 'GET /posts': fail(502, 'GitHub isn’t answering') },
        render: () => <Notes kind="post" />,
      },
      { id: 'post-draft', name: 'Draft', render: postScreen },
      {
        id: 'post-details',
        name: 'Details',
        press: ['More', 'Details'],
        render: postScreen,
      },
      {
        id: 'post-missing',
        name: 'Details needed to publish',
        render: () => (
          <DetailsSheet
            kind="post"
            isOpen
            asked
            data={{ title: '', date: '', status: 'draft' }}
            title={post.data.title}
            isLive={false}
            onChange={() => {}}
            uploadImage={async () => ''}
            onClose={() => {}}
          />
        ),
      },
      {
        id: 'post-live',
        name: 'Live post',
        render: () => note(addressOf(livePost)),
      },
      {
        id: 'post-loading',
        name: 'Live post, loading',
        answers: { 'GET /posts/0176-hanging-punctuation.md': undefined },
        render: () => note(addressOf(livePost)),
      },
      {
        id: 'post-publish',
        name: 'Publish',
        render: () => <Publish from={post} />,
      },
    ],
  },
  {
    name: 'Guides',
    steps: [
      {
        id: 'guides',
        name: 'Drafts and published',
        render: () => <Notes kind="guide" />,
      },
      {
        id: 'guides-sites',
        name: 'Choosing a site',
        press: ['Site: parchment.studio'],
        render: () => <Notes kind="guide" />,
      },
      {
        id: 'guides-unreachable',
        name: 'Couldn’t load',
        answers: {
          'GET /notes?site=parchment': fail(
            502,
            'GitHub refused the token: it can’t open stevemckinney/parchment'
          ),
        },
        render: () => <Notes kind="guide" />,
      },
      { id: 'guide-draft', name: 'Draft', render: guideScreen },
      {
        id: 'guide-menu',
        name: 'Draft’s menu',
        press: ['More'],
        render: guideScreen,
      },
      {
        id: 'guide-details',
        name: 'Details',
        press: ['More', 'Details'],
        render: guideScreen,
      },
      {
        id: 'guide-insert',
        name: 'Insert tab',
        view: 'phone',
        press: ['Insert'],
        render: guideScreen,
      },
      {
        id: 'guide-moving',
        name: 'Moving to Notes',
        answers: { 'PUT /drafts': undefined },
        press: ['More', 'Move to Notes'],
        render: guideScreen,
      },
      {
        id: 'guide-move-failed',
        name: 'Couldn’t move it',
        answers: { 'PUT /drafts': fail(502, 'GitHub isn’t answering.') },
        press: ['More', 'Move to Notes'],
        render: guideScreen,
      },
      {
        id: 'post-move',
        name: 'Moving a post’s details',
        press: ['More', 'Move to Guides'],
        render: postScreen,
      },
      {
        id: 'guide-publish',
        name: 'Publish',
        render: () => <Publish from={guide} />,
      },
      {
        id: 'guide-live',
        name: 'Live',
        render: () => (
          <Publish
            from={guide}
            phase={{
              name: 'live',
              result: {
                ...result,
                url: 'https://parchment.studio/guides/what-to-have-ready',
              },
            }}
          />
        ),
      },
    ],
  },
  {
    name: 'Note',
    steps: [
      { id: 'note-new', name: 'New', render: () => note('/new/2') },
      { id: 'note-draft', name: 'Draft', render: draftScreen },
      {
        id: 'note-keyboard',
        name: 'Keyboard up',
        view: 'phone',
        keyboard: true,
        render: draftScreen,
      },
      {
        id: 'note-undo',
        name: 'Something to undo',
        view: 'phone',
        keyboard: true,
        cursor: 'Lists line up',
        press: ['List', 'Numbered list'],
        render: draftScreen,
      },
      { id: 'note-live', name: 'Published', render: liveScreen },
      {
        id: 'note-changed',
        name: 'Published, with changes',
        copies: [copy(live)],
        render: liveScreen,
      },
      {
        id: 'note-menu',
        name: 'Draft’s menu',
        press: ['More'],
        render: draftScreen,
      },
      {
        id: 'note-more',
        name: 'Published note’s menu',
        copies: [copy(live)],
        press: ['More'],
        render: liveScreen,
      },
      {
        id: 'note-delete',
        name: 'Delete draft',
        press: ['More', 'Delete draft'],
        render: draftScreen,
      },
      {
        id: 'note-loading',
        name: 'Loading',
        answers: { 'GET /notes': undefined },
        render: draftScreen,
      },
      {
        id: 'note-offline',
        name: 'Offline',
        offline: true,
        copies: [copy(draft)],
        render: draftScreen,
      },
      {
        id: 'note-failed',
        name: 'Couldn’t save',
        answers: { 'PUT /drafts': fail(502, 'GitHub isn’t answering.') },
        copies: [copy(draft)],
        render: draftScreen,
      },
      {
        id: 'note-signed-out',
        name: 'Signed out',
        answers: { 'PUT /drafts': fail(401, 'Signed out') },
        copies: [copy(draft)],
        render: draftScreen,
      },
      {
        id: 'note-conflict',
        name: 'Changed on another device',
        copies: [copy(draft, 'older')],
        render: draftScreen,
      },
      {
        id: 'note-gone',
        name: 'Gone from another device',
        answers: { 'GET /notes': { ...list, drafts: [] } },
        copies: [copy(draft)],
        render: draftScreen,
      },
      {
        id: 'note-missing',
        name: 'Not here any more',
        render: () => note('/draft/nothing'),
      },
    ],
  },
  {
    name: 'Insert',
    steps: [
      ...['Text', 'Formatting', 'List', 'Components'].map((tab) => ({
        id: `tab-${tab.toLowerCase()}`,
        name: `${tab} tab`,
        view: 'phone' as const,
        press: [tab],
        render: draftScreen,
      })),
      {
        id: 'tab-keyboard',
        name: 'Formatting tab, keyboard up',
        view: 'phone',
        keyboard: true,
        press: ['Formatting'],
        render: draftScreen,
      },
      {
        id: 'list-keyboard',
        name: 'In a list, keyboard up',
        view: 'phone',
        keyboard: true,
        cursor: 'Lists line up',
        render: draftScreen,
      },
      {
        id: 'commands',
        name: 'Command menu',
        view: 'computer',
        press: ['All commands'],
        render: draftScreen,
      },
      {
        id: 'components',
        name: 'Components menu',
        view: 'computer',
        press: ['Components'],
        render: draftScreen,
      },
      ...specs.map((spec) => ({
        id: `insert-${spec.name.toLowerCase()}`,
        name: spec.label,
        render: insert(spec.name),
      })),
    ],
  },
  {
    name: 'Publish',
    steps: [
      { id: 'publish', name: 'Ready', render: publish({ name: 'ready' }) },
      {
        id: 'publish-problem',
        name: 'Won’t build',
        render: () => <Publish body={`${draft.body}\n\n<Icon`} />,
      },
      {
        id: 'publish-offline',
        name: 'Offline',
        offline: true,
        render: () => <Publish online={false} />,
      },
      {
        id: 'publish-merging',
        name: 'Merging',
        render: publish({ name: 'merging' }),
      },
      {
        id: 'publish-deploying',
        name: 'Deploying',
        render: publish({ name: 'deploying', result }),
      },
      {
        id: 'publish-slow',
        name: 'Taking a while',
        render: publish({ name: 'slow', result }),
      },
      {
        id: 'publish-live',
        name: 'Published',
        render: publish({ name: 'live', result }),
      },
      {
        id: 'publish-failed',
        name: 'Build failed',
        render: publish({ name: 'failed', result, logs }),
      },
      {
        id: 'publish-error',
        name: 'Couldn’t publish',
        render: publish({ name: 'error', error: broken }),
      },
    ],
  },
  {
    name: 'Proofread',
    steps: [
      {
        id: 'proofread-reading',
        name: 'Reading',
        answers: { 'POST /proofread': undefined },
        press: ['Proofread with Claude'],
        render: () => <Publish />,
      },
      {
        id: 'proofread',
        name: 'Suggestions',
        press: ['Proofread with Claude'],
        render: () => <Publish />,
      },
      {
        id: 'proofread-ask',
        name: 'Ask about one',
        press: ['Proofread with Claude', 'Ask'],
        render: () => <Publish />,
      },
      {
        id: 'proofread-clear',
        name: 'Nothing to fix',
        answers: { 'POST /proofread': { suggestions: [] } },
        press: ['Proofread with Claude'],
        render: () => <Publish />,
      },
      {
        id: 'proofread-failed',
        name: 'Couldn’t read it',
        answers: { 'POST /proofread': fail(502, 'Claude isn’t answering') },
        press: ['Proofread with Claude'],
        render: () => <Publish />,
      },
    ],
  },
  {
    name: 'Publish changes',
    steps: [
      { id: 'update', name: 'Ready', render: () => <Publish from={edited} /> },
      {
        id: 'update-changes',
        name: 'Changes',
        render: () => <Publish from={edited} view="changes" />,
      },
      {
        id: 'update-live',
        name: 'Updated',
        render: () => (
          <Publish from={edited} phase={{ name: 'live', result }} />
        ),
      },
    ],
  },
  {
    name: 'Unpublish',
    steps: [
      {
        id: 'unpublish',
        name: 'Confirm',
        render: unpublish({ name: 'ready' }),
      },
      {
        id: 'unpublish-merging',
        name: 'Merging',
        render: unpublish({ name: 'merging' }),
      },
      {
        id: 'unpublish-deploying',
        name: 'Deploying',
        render: unpublish({ name: 'deploying', result }),
      },
      {
        id: 'unpublish-slow',
        name: 'Taking a while',
        render: unpublish({ name: 'slow', result }),
      },
      {
        id: 'unpublish-live',
        name: 'Off the site',
        render: unpublish({ name: 'live', result }),
      },
      {
        id: 'unpublish-failed',
        name: 'Build failed',
        render: unpublish({ name: 'failed', result, logs }),
      },
      {
        id: 'unpublish-error',
        name: 'Couldn’t unpublish',
        render: unpublish({ name: 'error', error: broken }),
      },
      {
        id: 'unpublish-offline',
        name: 'Offline',
        render: unpublish({ name: 'offline' }),
      },
    ],
  },
  {
    name: 'Components',
    steps: [
      {
        id: 'note-row',
        name: 'Note row',
        height: 320,
        render: () => <components.NoteRow />,
      },
      {
        id: 'editor',
        name: 'Editor',
        height: 880,
        render: () => <components.Text />,
      },
      {
        id: 'bar',
        name: 'Bar',
        height: 480,
        render: () => <components.Bar />,
      },
      {
        id: 'rows',
        name: 'Rows',
        height: 260,
        render: () => <components.Rows />,
      },
      {
        id: 'suggestion',
        name: 'Suggestion',
        height: 470,
        render: () => <components.Suggestion />,
      },
      {
        id: 'progress',
        name: 'Progress',
        height: 720,
        render: () => <components.Phases result={result} logs={logs} />,
      },
      {
        id: 'changes',
        name: 'Changes',
        height: 500,
        render: () => <components.Differences />,
      },
      {
        id: 'buttons',
        name: 'Buttons',
        height: 260,
        render: () => <components.Buttons />,
      },
      {
        id: 'alerts',
        name: 'Alerts',
        height: 330,
        render: () => <components.Alerts />,
      },
    ],
  },
]

export const steps = groups.flatMap((group) => group.steps)
