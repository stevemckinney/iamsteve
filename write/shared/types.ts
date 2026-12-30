import type { Kind } from './kinds'

// Drafts live on the drafts branch as notes/<file>.md, and live notes on main
// as content/notes/<slug>.md, the same split /new-note and /publish use. A
// post is posts/<number>-<slug>.md, then content/blog/<number>-<slug>.md. The
// folders of each kind are in kinds.ts
export type Branch = 'drafts' | 'main'

// What’s said about a note or post beside its title and text. A note or
// guide only has a summary
export interface Details {
  summary?: string | null
  // For search engines, which get the summary without it
  metadesc?: string
  categories?: string[]
  // The featured image, on the post and on its cards
  large?: string
  medium?: string
}

export interface NoteData extends Details {
  title: string
  date: string
  // A note or guide’s published, and a post’s open, or unlisted when it’s only there
  // for those with its address
  status: 'draft' | 'published' | 'open' | 'unlisted' | 'closed'
  // A post’s address, when it isn’t the one its title makes
  fileroot?: string
  [key: string]: unknown
}

export interface Note {
  path: string
  branch: Branch
  // The file’s blob sha. A save sends back the one it started from, so it
  // never overwrites an edit made on another device
  sha: string
  data: NoteData
  body: string
}

// Something on the site, by the address another links to it with
export interface Link {
  kind: Kind
  title: string
  url: string
  date: string
}

// A post on the site, as the list shows it. Its text loads as it opens, as all
// of them together are a megabyte
export type Post = Omit<Note, 'body'>

// Drafts of both kinds, and the notes on the site
export interface NoteList {
  drafts: Note[]
  live: Note[]
}

// What the app sends to save or publish: the note as it is now, and the file
// it started from, if it has one yet
export interface NoteInput {
  // Which it is, for one with no file yet
  kind?: Kind
  path?: string
  sha?: string
  data: NoteData
  body: string
  // Saves sent since GitHub last answered one. A save whose answer was lost
  // on the way back may still have landed, and a file that matches one of
  // these is this device’s own
  sent?: Sent[]
  // What the pull request and its commits say, in place of the app’s own
  // “Add note: …” or “Update note: …”
  message?: string
}

export interface Sent {
  title: string
  body: string
  details?: Details
}

export interface Merge {
  url: string
  // The commit on main to watch go live
  commit: string
  // Not there when the change had gone through already, from an earlier try
  // whose answer didn’t arrive
  pr?: { number: number; url: string }
}

export type DeployState = 'waiting' | 'building' | 'live' | 'failed'

// The Worker answers a save that started from an older version of the file
// with 409 and the file as it is now
export interface Conflict {
  error: string
  current: Note | null
}

export interface Proofread {
  // Which it is, so Claude knows the site it’s for
  kind?: Kind
  title: string
  summary?: string | null
  body: string
}

// A change Claude suggests, found by its original text in one field
export interface Suggestion {
  field: 'title' | 'summary' | 'body'
  kind: 'spelling' | 'grammar' | 'punctuation' | 'style'
  original: string
  replacement: string
  reason: string
}

// The writer’s question about a suggestion, with the note it’s in and what
// was asked about it before
export interface Question extends Proofread {
  suggestion: Suggestion
  thread: { question: string; answer: string }[]
  question: string
}

// Claude’s answer, and the change again as it would now make it, for the same
// original text. The original itself when it should stay as written
export interface Answer {
  answer: string
  replacement: string
}
