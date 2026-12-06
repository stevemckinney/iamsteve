// Drafts live on the drafts branch as notes/<file>.md, and live notes on main
// as content/notes/<slug>.md, the same split /new-note and /publish use
export type Branch = 'drafts' | 'main'

export interface NoteData {
  title: string
  date: string
  status: 'draft' | 'published'
  summary?: string | null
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

// A post or note on the site, by the address a note links to it with
export interface Link {
  kind: 'post' | 'note'
  title: string
  url: string
  date: string
}

export interface NoteList {
  drafts: Note[]
  live: Note[]
}

// What the app sends to save or publish: the note as it is now, and the file
// it started from, if it has one yet
export interface NoteInput {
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
}

export interface Merge {
  url: string
  // The commit on main to watch Vercel deploy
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
