import type { Local } from '../src/local'
import type { Link, Note, NoteList, Suggestion } from '../shared/types'

// The notes the steps open with
const text = `Writing apps that hang their markup, so a heading’s marks sit out in the margin, keep the text’s edge clean while you write.

## Why it matters

- The edge of the text stays put
- Lists line up with paragraphs
- Quotes read as quotes

> The best tools disappear while you use them.

It takes a **little** care, as the marks need a seperate column and the text needs to know where it’s [own edge](/blog/hanging-punctuation) is.`

export const draft: Note = {
  path: 'notes/hanging-punctuation-in-a-text-field.md',
  branch: 'drafts',
  sha: 'a1',
  data: {
    title: 'Hanging punctuation in a text field',
    date: '2026-11-29T20:14:00.000Z',
    status: 'draft',
    summary: 'Why a writing app should keep its markup in the margin.',
  },
  body: text,
}

export const guide: Note = {
  path: 'guides/what-to-have-ready.md',
  branch: 'drafts',
  sha: 'g1',
  data: {
    title: 'What to have ready before a website project',
    date: '2026-12-20T09:00:00.000Z',
    status: 'draft',
    summary: 'The few things worth gathering before the first call.',
  },
  body: `You don’t need a brief to start. A few things do make the first conversation more useful.

- Who the site is for
- What you’d like them to do
- Anything you already have, such as a logo or photos`,
}

export const guides: NoteList = {
  drafts: [guide],
  live: [
    {
      path: 'src/content/guides/choosing-a-domain-name.md',
      branch: 'main',
      sha: 'g2',
      data: {
        title: 'Choosing a domain name',
        date: '2026-12-10T09:00:00.000Z',
        status: 'published',
        summary: 'What makes a good one, and what to do when it’s taken.',
      },
      body: 'A domain name is one of the few parts of a website that’s hard to change later.',
    },
  ],
}

const other: Note = {
  path: 'notes/notes-from-the-phone.md',
  branch: 'drafts',
  sha: 'b1',
  data: {
    title: 'Notes from the phone',
    date: '2026-11-30T08:02:00.000Z',
    status: 'draft',
  },
  body: 'A quick test of writing on the go.',
}

export const live: Note = {
  path: 'content/notes/a-button-is-a-promise.md',
  branch: 'main',
  sha: 'c1',
  data: {
    title: 'A button is a promise',
    date: '2026-10-12T09:30:00.000Z',
    status: 'published',
    summary: 'What a button says should be what happens.',
  },
  body: `A button says what happens next. When it does something else, people stop believing the rest of them.

Name it for the result, not the action behind it.

## Say what happens

Save says less than Save draft. Publish says more than Submit.

It’s the smallest piece of writing on the page, and the one read most often.

## Keep it

Once it’s named, the name follows it into the message that says it worked.`,
}

export const edited: Note = {
  ...live,
  data: { ...live.data, title: 'A button makes a promise' },
  body: live.body
    .replace('people stop believing', 'people soon stop trusting')
    .replace('Save says less than Save draft. ', '')
    .replace(
      '\n\n## Keep it',
      '\n\nIf two buttons need the same name, one of them isn’t needed.\n\n## Keep it'
    ),
}

const older: Note = {
  path: 'content/notes/art-movements-on-the-web-and-what-they-left-behind.md',
  branch: 'main',
  sha: 'd1',
  data: {
    title: 'Art movements on the web, and what each of them left behind',
    date: '2025-06-02T11:00:00.000Z',
    status: 'published',
  },
  body: 'Brutalism came back as a stylesheet, and stayed as an attitude to defaults.',
}

export const post: Note = {
  path: 'posts/0178-optical-sizes-on-the-web.md',
  branch: 'drafts',
  sha: 'p1',
  data: {
    title: 'Optical sizes on the web',
    date: '2026-12-02T10:00:00.000Z',
    status: 'draft',
    categories: ['Typography', 'CSS'],
    summary: 'What font-optical-sizing does, and when to set it yourself.',
    large: '/images/blog/0177-simple-analytics-featured-image.svg',
    medium: '/images/blog/0177-simple-analytics-featured-image.svg',
  },
  body: 'A typeface drawn for a caption isn’t the one you’d want at the top of a poster.',
}

export const livePost: Note = {
  ...post,
  path: 'content/blog/0176-hanging-punctuation.md',
  branch: 'main',
  sha: 'q1',
  data: {
    ...post.data,
    title: 'Hanging punctuation',
    date: '2026-03-01T10:00:00.000Z',
    status: 'open',
    summary: 'Marks in the margin, and what browsers make of them.',
    metadesc: 'How to hang punctuation in CSS, and where it works.',
    large: undefined,
    medium: undefined,
  },
}

export const list = { drafts: [draft, other, post], live: [live, older] }

// A copy on this device, with edits GitHub doesn’t have
export const copy = (note: Note, sha = note.sha): Local => ({
  key: note.path,
  base: { path: note.path, branch: note.branch, sha },
  data: note.data,
  body: `${note.body}\n\nOne more line, written since.`,
  edited: Date.now(),
})

export const started: Local = {
  key: 'new/1',
  base: null,
  data: { title: 'Started on the train', date: '', status: 'draft' },
  body: 'No signal, so this waits here.',
  edited: Date.now(),
}

export const links: Link[] = [
  {
    kind: 'post',
    title: 'Hanging punctuation',
    url: '/blog/hanging-punctuation',
    date: '2026-03-01',
  },
  {
    kind: 'note',
    title: live.data.title,
    url: '/notes/a-button-is-a-promise',
    date: live.data.date,
  },
]

export const suggestions: Suggestion[] = [
  {
    field: 'body',
    kind: 'spelling',
    original: 'a seperate column',
    replacement: 'a separate column',
    reason: 'Spelling',
  },
  {
    field: 'body',
    kind: 'grammar',
    original: 'where it’s [own edge]',
    replacement: 'where its [own edge]',
    reason: 'Its, as the edge belongs to the text',
  },
  {
    field: 'summary',
    kind: 'style',
    original: 'should keep its markup in the margin',
    replacement: 'should hang its markup in the margin',
    reason: 'Matches the title',
  },
]

// One of everything the editor styles
export const everything = `A paragraph with **bold**, *italic*, \`code\` and a [link](/blog/hanging-punctuation).

## Heading

### Subheading

- A list
- With a second item that runs on for long enough to wrap onto another line on a phone
  - And one inside it

1. First
2. Second

> A quote, with the line that says where it’s from.
> — A note to self

\`\`\`css
.note {
  hanging-punctuation: first last;
}
\`\`\`

An icon <Icon icon="pen" size={16} variant="none" /> in a line.

<Chat title="On the phone">
  <ChatMessage>Did it save?</ChatMessage>
  <ChatMessage align="right">It did.</ChatMessage>
</Chat>`
