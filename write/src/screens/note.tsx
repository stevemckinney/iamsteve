import type { EditorView, ViewUpdate } from '@codemirror/view'
import { ChevronLeft, Ellipsis } from '@parchment/loupe/icons'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogHeading,
  Link,
  Menu,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Modal,
  ProgressBar,
  Status,
} from '@parchment/loupe/ui'
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import {
  detailsOf,
  missingFrom,
  postSlug,
  sameDetails,
} from '../../shared/details'
import {
  kindOf,
  kinds,
  kindsOf,
  siteOf,
  sites,
  slugOf,
  type Kind,
  type SiteId,
} from '../../shared/kinds'
import { slugify } from '../../shared/slug'
import type { Note, NoteData, Sent, Suggestion } from '../../shared/types'
import { longDate } from '../dates'
import { toBase64 } from '../files'
import { glass } from '../glass'
import { api, ApiError, type Published } from '../api'
import { checkBody } from '../check'
import { DetailsSheet, type Change } from '../details-sheet'
import {
  findComponent,
  writeComponent,
  type ComponentSpec,
  type Found,
  type Values,
} from '../editor/components'
import { Editor, replaceText } from '../editor/editor'
import { activeFormats, type Formats } from '../editor/format'
import { accepted, addImages } from '../editor/images'
import { History, stepsOf, type Steps } from '../history'
import { InsertSheet } from '../insert-sheet'
import {
  afterKeyboard,
  hideKeyboard,
  isTouch,
  keyboardMotion,
  useKeyboardUp,
  useViewportFrame,
} from '../keyboard'
import { KeyboardBar } from '../keyboard-bar'
import { clearLocal, readLocal, writeLocal } from '../local'
import { copyDraft, leavesBehind } from '../move'
import { MoveDialog, type Moving } from '../move-dialog'
import { usePublish } from '../publish-flow'
import { UnpublishSheet } from '../publish-sheet'
import {
  goBack,
  goUp,
  leavePublished,
  openFurther,
  replacePath,
  switchTo,
} from '../router'
import { holdNote, useOnline } from '../offline'
import { addressOf, listOf, noteAddress, type Route } from '../routes'
import {
  currentList,
  findNote,
  isLivePost,
  loadNotes,
  openPost,
  replaceNote,
  useNotes,
} from '../store'
import { PublishScreen } from './publish'

type NoteRoute = Extract<Route, { name: 'note' }>

export function NoteScreen({ route }: { route: NoteRoute }) {
  const { path } = route
  const kind = kindOf(route.key)
  const { site } = kinds[kind]
  const notes = useNotes(site)
  // The note it opened with. Once open, the screen stays on it as it moves,
  // from a new note to a draft and from a draft to the site
  const [opened, setOpened] = useState<{
    remote: Note | null | undefined
  } | null>(null)
  // A post on the site loads by itself, as it’s opened
  const [openError, setOpenError] = useState<ApiError | null>(null)
  useEffect(() => {
    if (path && isLivePost(path)) openPost(path).catch(setOpenError)
    if (!currentList(site)) void loadNotes(site)
    // Only the one it opened on, as the screen keeps hold of it from there
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (opened) return <Writer route={route} remote={opened.remote} />

  // A saved note waits for the list, so it opens on what GitHub has and saves
  // to the same file. Only if the list can’t load does a copy kept here open
  // without it
  const onBlog = path && isLivePost(path)
  const loaded = onBlog ? path in notes.opened : notes.list
  const error = onBlog ? openError : notes.error
  const local = readLocal(route.key)
  if (path && !loaded && !(error && local)) {
    return (
      <Frame kind={kind}>
        {error ? (
          <Alert tone="danger" title={`Couldn’t load this ${kind}`}>
            {error.message}
          </Alert>
        ) : (
          <ProgressBar
            isIndeterminate
            aria-label={`Loading the ${kind}`}
            className="mt-10"
          />
        )}
      </Frame>
    )
  }
  const remote = !path ? null : loaded ? findNote(path) ?? null : undefined
  if (path && loaded && !remote && !local) {
    return (
      <Frame kind={kind}>
        <p className="mt-10 text-body text-muted">
          This {kind} isn’t here any more.
        </p>
      </Frame>
    )
  }
  setOpened({ remote })
  return null
}

function Frame({ kind, children }: { kind: Kind; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-[max(env(safe-area-inset-top),1rem)] md:px-10">
      <Link
        href={listOf[kind]}
        routerOptions={{ back: true }}
        className="[--link-underline:transparent] flex items-center gap-1 text-control"
      >
        <ChevronLeft />
        {kinds[kind].title}
      </Link>
      {children}
    </main>
  )
}

type Status =
  | 'saved'
  | 'waiting'
  | 'saving'
  | 'offline'
  | 'untitled'
  | 'changed'
  | 'failed'
  | 'conflict'

// Saving happens quietly as you write, so only what needs a second look
// says anything
const statusLabels: Record<Status, string> = {
  saved: '',
  waiting: '',
  saving: '',
  offline: 'On this device',
  untitled: 'On this device',
  changed: '',
  failed: 'Couldn’t save',
  conflict: '',
}

// A draft says it’s on GitHub, more quietly still, and isn’t read out each
// time it saves
const savingLabels: Partial<Record<Status, string>> = {
  saved: 'Saved',
  waiting: 'Saving…',
  saving: 'Saving…',
}

const blank: Formats = {
  bold: false,
  italic: false,
  code: false,
  link: false,
  heading: 0,
  list: null,
  quote: false,
  language: null,
}

interface Start {
  base: Note | null
  data: NoteData
  body: string
  edited: boolean
  // What changed on GitHub since the copy here was kept, or null if its file
  // has gone, for the screen to ask which version to keep
  conflict?: Note | null
  sent: Sent[]
  // Opened from the copy here without the list, so there’s no version from
  // GitHub to go back to
  unsure?: boolean
}

// Where a note starts: the version on GitHub, or the one on this device if it
// has edits that haven’t got there. If both changed, the one here shows and
// the screen asks which to keep. Without the list, remote is undefined
function begin(route: NoteRoute, remote: Note | null | undefined): Start {
  let local = readLocal(route.key)
  if (
    local &&
    remote &&
    local.data.title === remote.data.title &&
    local.body === remote.body &&
    sameDetails(local.data, remote.data) &&
    (local.data.fileroot ?? '') === (remote.data.fileroot ?? '')
  ) {
    clearLocal(route.key)
    local = null
  }
  if (!local) {
    const empty: NoteData = { title: '', date: '', status: 'draft' }
    return {
      base: remote ?? null,
      data: remote?.data ?? empty,
      body: remote?.body ?? '',
      edited: false,
      sent: [],
    }
  }
  const start = {
    data: local.data,
    body: local.body,
    edited: true,
    sent: local.sent ?? [],
  }
  if (remote === undefined) {
    const base = local.base && {
      ...local.base,
      data: local.data,
      body: local.body,
    }
    return { ...start, base, unsure: true }
  }
  // Its file has gone: deleted, published or moved on another device
  if (!remote && local.base) return { ...start, base: null, conflict: null }
  if (remote && local.base && local.base.sha !== remote.sha) {
    return { ...start, base: remote, conflict: remote }
  }
  return { ...start, base: remote }
}

function Writer({
  route,
  remote,
}: {
  route: NoteRoute
  remote: Note | null | undefined
}) {
  const kind = kindOf(route.key)
  const isPost = kind === 'post'
  const [start] = useState(() => begin(route, remote))
  const [base, setBaseState] = useState<Note | null>(start.base)
  const [title, setTitleState] = useState(start.data.title)
  const [status, setStatus] = useState<Status>(() =>
    !start.edited
      ? 'saved'
      : start.base?.branch === 'main'
      ? 'changed'
      : start.data.title.trim()
      ? 'waiting'
      : 'untitled'
  )
  const [problem, setProblem] = useState<string | null>(null)
  const [signedOut, setSignedOut] = useState(false)
  const [conflict, setConflictState] = useState<Note | null | undefined>(
    start.conflict
  )
  const [formats, setFormats] = useState<Formats>(blank)
  const [steps, setSteps] = useState<Steps>({ undo: false, redo: false })
  // The title’s a field of its own, with its own undo
  const [inTitle, setInTitle] = useState(false)
  const [component, setComponent] = useState<Found | null>(null)
  const [inserting, setInserting] = useState<{
    spec: ComponentSpec
    editing: Found | null
  } | null>(null)
  const [unpublishing, setUnpublishing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [moving, setMoving] = useState<Moving | null>(null)
  // A post’s details, open to look at or because Publish needs one of them
  const [detailing, setDetailing] = useState<'open' | 'asked' | null>(null)
  const [imageProblem, setImageProblem] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  // For a change made from the publish screen, which reads the note’s refs
  const [, refresh] = useReducer((count: number) => count + 1, 0)

  const view = useRef<EditorView | null>(null)
  const baseRef = useRef(start.base)
  // Saving waits while a conflict is open. A ref, as a save can start from a
  // timer set before the conflict
  const conflictRef = useRef(start.conflict)
  const titleRef = useRef(start.data.title)
  const data = useRef(start.data)
  const body = useRef(start.body)
  const key = useRef(route.key)
  // Saves sent without an answer back, which may have landed all the same.
  // Sent with the next save, they let GitHub’s copy be known as this one’s
  const unanswered = useRef(start.sent)
  // While it’s open, this screen saves its note, and syncing leaves it alone
  const release = useRef(() => {})
  // Closed, the screen’s last save still finishes, but its address is the
  // list’s by then
  const closed = useRef(false)
  // Each change counts up, and a save remembers the count it sent, so an
  // edit made while it was on its way still gets saved
  const version = useRef(start.edited ? 1 : 0)
  const saved = useRef(0)
  const saving = useRef<Promise<void> | null>(null)
  const timers = useRef<{ save?: number; local?: number }>({})
  const titleField = useRef<HTMLTextAreaElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useViewportFrame(frame, scroller)

  // Once the title’s gone up under the header, it shows small in the header,
  // as iOS has it. The header’s measured while the note’s on screen, as
  // it isn’t when the note opens on publishing
  const header = useRef<HTMLElement>(null)
  const [titled, setTitled] = useState(false)
  const showing = route.view === 'note'
  useEffect(() => {
    if (!showing) return
    const observer = new IntersectionObserver(
      ([entry]) =>
        setTitled(
          !entry.isIntersecting &&
            entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0)
        ),
      {
        root: scroller.current,
        rootMargin: `-${header.current!.offsetHeight}px 0px 0px 0px`,
      }
    )
    observer.observe(titleField.current!)
    return () => observer.disconnect()
  }, [showing])

  const isLive = base?.branch === 'main'
  const liveSlug = isLive ? slugOf(base!.path) : null
  const slug = !isPost
    ? slugify(title)
    : liveSlug ?? postSlug({ title, fileroot: data.current.fileroot })

  function setConflict(note: Note | null | undefined) {
    conflictRef.current = note
    setConflictState(note)
  }

  function setBase(note: Note | null) {
    baseRef.current = note
    setBaseState(note)
  }

  function keepLocal() {
    writeLocal({
      key: key.current,
      base: baseRef.current
        ? {
            path: baseRef.current.path,
            branch: baseRef.current.branch,
            sha: baseRef.current.sha,
          }
        : null,
      data: { ...data.current, title: titleRef.current },
      body: body.current,
      edited: Date.now(),
      sent: unanswered.current,
    })
  }

  function changed() {
    version.current++
    window.clearTimeout(timers.current.local)
    timers.current.local = window.setTimeout(keepLocal, 250)
    if (baseRef.current?.branch === 'main') return setStatus('changed')
    if (!titleRef.current.trim()) return setStatus('untitled')
    setStatus('waiting')
    window.clearTimeout(timers.current.save)
    // Saved to the drafts branch a few seconds after typing stops, so a
    // burst of writing is one commit rather than dozens
    timers.current.save = window.setTimeout(save, 4000)
  }

  async function save() {
    window.clearTimeout(timers.current.save)
    if (saving.current) {
      await saving.current
      return save()
    }
    if (
      version.current === saved.current ||
      baseRef.current?.branch === 'main' ||
      conflictRef.current !== undefined
    )
      return
    if (!titleRef.current.trim()) return setStatus('untitled')
    const sent = version.current
    const first = !baseRef.current
    const attempt: Sent = {
      title: titleRef.current,
      body: body.current,
      details: detailsOf(data.current),
    }
    const run = (async () => {
      setStatus('saving')
      try {
        const note = await api.save({
          kind,
          path: baseRef.current?.path,
          sha: baseRef.current?.sha,
          data: { ...data.current, title: attempt.title },
          body: attempt.body,
          sent: unanswered.current.length ? unanswered.current : undefined,
        })
        unanswered.current = []
        replaceNote(baseRef.current, note)
        data.current = {
          ...note.data,
          ...detailsOf(data.current),
          fileroot: data.current.fileroot,
          title: titleRef.current,
        }
        setBase(note)
        saved.current = sent
        if (first) {
          clearLocal(key.current)
          rekey(note.path)
          if (!closed.current) replacePath(addressOf(note))
        }
        setProblem(null)
        setSignedOut(false)
        if (version.current === sent) {
          clearLocal(key.current)
          setStatus('saved')
        } else {
          keepLocal()
          setStatus('waiting')
          timers.current.save = window.setTimeout(save, 4000)
        }
      } catch (error) {
        // A connection lost on the way back can still have saved it
        if (error instanceof ApiError && error.status === 0) {
          unanswered.current = [...unanswered.current, attempt].slice(-3)
        }
        failed(error)
      }
    })()
    saving.current = run
    await run
    saving.current = null
  }

  // The note moves, from a new one to a draft or a draft to the site, and the
  // screen keeps hold of it under its new name
  function rekey(next: string) {
    release.current()
    key.current = next
    // Once closed, its last save lets go when it’s done
    release.current = closed.current ? () => undefined : holdNote(next)
  }

  function failed(error: unknown) {
    keepLocal()
    // A 409 without the note is a name or address taken, not a conflict
    if (
      error instanceof ApiError &&
      error.status === 409 &&
      error.current !== undefined
    ) {
      return onConflict(error.current)
    }
    if (error instanceof ApiError && error.status === 0)
      return setStatus('offline')
    if (error instanceof ApiError && error.status === 401) {
      setSignedOut(true)
      return setStatus('offline')
    }
    setStatus('failed')
    setProblem(error instanceof Error ? error.message : String(error))
  }

  // Changed on another device, or gone from it, so the screen asks which
  // version to keep
  function onConflict(current: Note | null) {
    keepLocal()
    setConflict(current)
    setStatus('conflict')
  }

  // Anything waiting is sent when the app goes to the background, when the
  // connection comes back, and when the screen closes
  useEffect(() => {
    closed.current = false
    release.current = holdNote(key.current)
    const hidden = () => {
      if (document.visibilityState !== 'hidden') return
      window.clearTimeout(timers.current.local)
      if (version.current !== saved.current) keepLocal()
      void save()
    }
    const online = () => void save()
    document.addEventListener('visibilitychange', hidden)
    addEventListener('online', online)
    const pending =
      version.current !== saved.current
        ? window.setTimeout(save, 1000)
        : undefined
    return () => {
      closed.current = true
      window.clearTimeout(pending)
      document.removeEventListener('visibilitychange', hidden)
      removeEventListener('online', online)
      window.clearTimeout(timers.current.local)
      if (version.current !== saved.current) keepLocal()
      // Let go once the last save is done, so syncing can’t send it twice
      const done = release.current
      void save().finally(done)
    }
    // save reads refs, so the one from the first render is enough
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // One of Claude’s suggestions, put in place of the words it found
  function fix({ field, original, replacement }: Suggestion) {
    if (field === 'title') {
      return editTitle(titleRef.current.replace(original, () => replacement))
    }
    if (field === 'summary') {
      return editDetails({
        summary: (data.current.summary ?? '').replace(
          original,
          () => replacement
        ),
      })
    }
    const at = body.current.indexOf(original)
    if (at < 0 || !view.current) return
    view.current.dispatch({
      changes: { from: at, to: at + original.length, insert: replacement },
      userEvent: 'input.proofread',
    })
    refresh()
  }

  function editDetails(change: Change) {
    data.current = { ...data.current, ...change }
    changed()
    refresh()
  }

  function editTitle(value: string) {
    const next = value.replace(/\s*\n\s*/g, ' ')
    titleRef.current = next
    setTitleState(next)
    changed()
  }

  // Runs on every keystroke, so it only sets what’s changed, and typing
  // doesn’t redraw the screen
  function onUpdate(update: ViewUpdate) {
    const next = activeFormats(update.state)
    setFormats((current) =>
      (Object.keys(next) as (keyof Formats)[]).every(
        (name) => current[name] === next[name]
      )
        ? current
        : next
    )
    const history = stepsOf(update.state)
    setSteps((current) =>
      current.undo === history.undo && current.redo === history.redo
        ? current
        : history
    )
    const found = findComponent(
      update.state.doc.toString(),
      update.state.selection.main.head
    )
    setComponent((current) =>
      current?.from === found?.from && current?.to === found?.to
        ? current
        : found
    )
  }

  function submitComponent(spec: ComponentSpec, values: Values) {
    const editor = view.current
    if (!editor) return
    const text = writeComponent(spec, values)
    const editing = inserting?.editing
    if (editing) {
      editor.dispatch({
        changes: { from: editing.from, to: editing.to, insert: text },
        selection: { anchor: editing.from + text.length },
      })
    } else if (spec.inline) {
      const { from, to } = editor.state.selection.main
      editor.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length },
      })
    } else {
      insertBlock(editor, text)
    }
    editor.focus()
  }

  // Named for the note, as the site’s own images are
  async function uploadImage(file: File) {
    if (file.size > 10_000_000) {
      throw new Error(`${file.name} is over 10MB`)
    }
    const { src } = await api.image({
      kind,
      name: slugify(titleRef.current).slice(0, 60) || 'image',
      type: file.type,
      data: await toBase64(file),
    })
    return src
  }

  // Sends the note as it is now, once what’s on its way has landed
  async function settle() {
    window.clearTimeout(timers.current.save)
    if (saving.current) await saving.current
    return baseRef.current
  }

  async function send(mode: 'publish' | 'update', message: string) {
    const note = await settle()
    await checkBody(body.current, kind)
    const input = {
      kind,
      path: note?.path,
      sha: note?.sha,
      data: { ...data.current, title: titleRef.current },
      body: body.current,
      sent: unanswered.current.length ? unanswered.current : undefined,
      message: message || undefined,
    }
    return mode === 'update' ? api.update(input) : api.publish(input)
  }

  async function unpublish() {
    const note = await settle()
    return api.unpublish({ path: note!.path, sha: note!.sha })
  }

  function published(
    result: Published,
    mode: 'publish' | 'update' | 'unpublish'
  ) {
    replaceNote(baseRef.current, result.note)
    clearLocal(key.current)
    rekey(result.note.path)
    data.current = {
      ...result.note.data,
      ...detailsOf(data.current),
      title: titleRef.current,
    }
    unanswered.current = []
    setBase(result.note)
    // On the publish screen, its address follows the note’s new one
    const further = location.pathname.slice(
      noteAddress(location.pathname).length
    )
    if (!closed.current) replacePath(addressOf(result.note) + further)
    if (mode === 'unpublish' && version.current !== saved.current) {
      // Edits made to the live version follow it into the draft
      setStatus('waiting')
      void save()
    } else {
      saved.current = version.current
      setStatus('saved')
    }
  }

  // Publishing goes on while the note’s open, on its publish screen or not,
  // and keeps to what it set out as, a draft going live or an update
  const publishMode = useRef<'publish' | 'update'>('publish')
  const publishedFrom = useRef<Note | null>(null)
  const publishing = usePublish({
    onDone: (result) => published(result, publishMode.current),
    onConflict: (current) => {
      goUp(noteAddress(location.pathname))
      onConflict(current)
    },
  })

  async function deleteNote() {
    const note = baseRef.current
    window.clearTimeout(timers.current.save)
    window.clearTimeout(timers.current.local)
    version.current = saved.current
    try {
      if (note)
        await api.remove({
          path: note.path,
          sha: note.sha,
          title: titleRef.current,
        })
      replaceNote(note, null)
      clearLocal(key.current)
      goBack()
    } catch (error) {
      setDeleting(false)
      failed(error)
    }
  }

  // To another site’s drafts. The copy there is saved before this one goes
  async function move(to: Kind) {
    setMoving({ to, step: 'moving' })
    await settle()
    const from = baseRef.current!
    let copied: Note | undefined
    try {
      copied = await copyDraft(kind, to, {
        data: { ...data.current, title: titleRef.current },
        body: body.current,
      })
      replaceNote(null, copied)
      await api.remove({
        path: from.path,
        sha: from.sha,
        title: titleRef.current,
      })
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      return setMoving({
        to,
        step: 'failed',
        message: copied
          ? `It’s in ${kinds[to].title} now, but couldn’t be taken out of ${kinds[kind].title}. ${reason}`
          : reason,
      })
    }
    window.clearTimeout(timers.current.local)
    version.current = saved.current
    replaceNote(from, null)
    clearLocal(key.current)
    switchTo(addressOf(copied))
  }

  function keepMine() {
    const current = conflict
    setConflict(undefined)
    setBase(current ?? null)
    if (current?.branch === 'main') return setStatus('changed')
    saved.current = -1
    void save()
  }

  // Puts a version from GitHub in place of what’s here
  function takeVersion(note: Note) {
    setConflict(undefined)
    data.current = note.data
    titleRef.current = note.data.title
    setTitleState(note.data.title)
    requestAnimationFrame(() => fit(titleField.current))
    body.current = note.body
    if (view.current) replaceText(view.current, note.body)
    window.clearTimeout(timers.current.local)
    window.clearTimeout(timers.current.save)
    setBase(note)
    saved.current = version.current
    unanswered.current = []
    clearLocal(key.current)
    setStatus('saved')
  }

  // Publishing needs an address, which comes from the title. The menu gives
  // the focus back to its button as it closes, which passes it on to the title
  const untitled = useRef(false)
  function publish() {
    if (slug) return openPublish()
    untitled.current = true
  }
  function askTitle() {
    const field = titleField.current
    if (!untitled.current || !field) return
    untitled.current = false
    field.focus()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    field.animate(
      [
        { translate: '0' },
        { translate: '-4px' },
        { translate: '3px' },
        { translate: '-2px' },
        { translate: '0' },
      ],
      250
    )
  }

  // Where the note’s scrolled to, for coming back from publishing
  const scrollTop = useRef(0)
  function openPublish() {
    scrollTop.current = scroller.current?.scrollTop ?? 0
    if (publishing.phase.name !== 'ready' && !('result' in publishing.phase))
      publishing.reset()
    openFurther(`${noteAddress(location.pathname)}/publish`)
  }
  useLayoutEffect(() => {
    if (route.view === 'note') scroller.current?.scrollTo(0, scrollTop.current)
    else scrollTo(0, 0)
  }, [route.view])

  // On a phone the keyboard goes before the sheet comes up. A sheet that
  // comes up as the keyboard goes drops by its height partway, and closes
  function openInsert(spec: ComponentSpec, editing: Found | null = null) {
    if (isTouch) hideKeyboard()
    afterKeyboard(() => setInserting({ spec, editing }))
  }

  function openDetails() {
    if (isTouch) hideKeyboard()
    afterKeyboard(() => setDetailing('open'))
  }

  // On a phone, undo and redo take the title’s place in the header while the
  // keyboard’s up, as there isn’t the room for both
  const isWriting = useKeyboardUp()
  const online = useOnline()
  const label = statusLabels[status]
  // Not for a new note till it’s first saved. A live one says whether it has
  // changes, which stay on this device till they’re published
  const progress = isLive
    ? status === 'changed'
      ? 'Unpublished changes'
      : 'Published'
    : online && (base || status !== 'saved')
    ? savingLabels[status]
    : undefined

  // Once it’s under way, the screen keeps to what it set out to publish, as
  // the note becomes the live one when it merges
  const started = !['ready', 'offline'].includes(publishing.phase.name)
  const publishScreen = route.view !== 'note' && (
    <PublishScreen
      view={route.view}
      kind={kind}
      mode={started ? publishMode.current : isLive ? 'update' : 'publish'}
      title={title}
      slug={slug}
      liveSlug={liveSlug}
      details={data.current}
      body={body.current}
      live={started ? publishedFrom.current : isLive ? base : null}
      phase={publishing.phase}
      online={online}
      onDetails={() => setDetailing('open')}
      onPublish={(message) => {
        const missing = missingFrom(data.current)
        if (isPost && (missing.category || missing.summary))
          return setDetailing('asked')
        publishMode.current = isLive ? 'update' : 'publish'
        publishedFrom.current = isLive ? base : null
        void publishing.start(() => send(publishMode.current, message))
      }}
      onFix={fix}
      onBack={() =>
        goUp(
          route.view === 'changes'
            ? `${noteAddress(location.pathname)}/publish`
            : noteAddress(location.pathname)
        )
      }
      onChanges={() =>
        openFurther(`${noteAddress(location.pathname)}/publish/changes`)
      }
      onDone={leavePublished}
    />
  )

  return (
    <>
      {publishScreen}
      {kind !== 'note' && (
        <DetailsSheet
          kind={kind}
          isOpen={detailing !== null}
          asked={detailing === 'asked'}
          data={data.current}
          title={title}
          isLive={isLive}
          onChange={editDetails}
          uploadImage={uploadImage}
          onClose={() => setDetailing(null)}
        />
      )}
      <div
        ref={frame}
        hidden={route.view !== 'note'}
        className={`fixed inset-0 ${
          isTouch ? `transition-[height] ${keyboardMotion}` : ''
        }`}
      >
        <div
          ref={scroller}
          className="h-full overflow-y-auto overscroll-y-contain"
        >
          {/* No bar, as in Notes: the buttons float over the note as it
              scrolls, until the title’s up here and the note fades out under it */}
          <header
            ref={header}
            className={`pointer-events-none sticky top-0 z-30 pt-[env(safe-area-inset-top)] before:absolute before:inset-x-0 before:top-0 before:-bottom-6 before:-z-10 before:bg-[linear-gradient(to_top,transparent,var(--color-ground)_1.5rem)] before:transition-opacity before:duration-200 before:ease-out motion-reduce:before:transition-none ${
              titled ? '' : 'before:opacity-0'
            }`}
          >
            <div className="mx-auto grid max-w-3xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 md:px-6">
              <div className="flex items-center gap-2">
                <Link
                  href={listOf[kind]}
                  routerOptions={{ back: true }}
                  aria-label={kinds[kind].title}
                  className={`[--link-underline:transparent] grid size-11 place-items-center rounded-full text-control ${glass}`}
                >
                  <ChevronLeft />
                </Link>
                {(!isTouch || isWriting) && (
                  <History
                    view={view.current}
                    steps={inTitle ? { undo: false, redo: false } : steps}
                  />
                )}
              </div>
              <p
                aria-hidden
                className={`min-w-0 truncate text-control font-semibold text-ink transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                  titled && !isWriting ? '' : 'opacity-0'
                }`}
              >
                {title}
              </p>
              <div className="flex items-center gap-2 justify-self-end">
                {!online ? (
                  <Status variant="badge" className="pointer-events-auto">
                    Offline
                  </Status>
                ) : (
                  label && (
                    <span className="text-label text-muted" role="status">
                      {label}
                    </span>
                  )
                )}
                <div className={`rounded-full p-0.5 ${glass}`}>
                  <MenuTrigger>
                    <Button
                      variant="ghost"
                      aria-label="More"
                      onFocus={askTitle}
                      className="size-10 rounded-full"
                    >
                      <Ellipsis />
                    </Button>
                    <Menu placement="bottom end">
                      {(!isLive || status === 'changed') && (
                        <>
                          <MenuItem onAction={isLive ? openPublish : publish}>
                            {isLive ? 'Publish changes' : 'Publish'}
                          </MenuItem>
                          <MenuSeparator />
                        </>
                      )}
                      {kind !== 'note' && (
                        <MenuItem onAction={openDetails}>Details</MenuItem>
                      )}
                      {isLive && (
                        <MenuItem
                          href={`${siteOf(kind).url}/${
                            kinds[kind].address
                          }/${liveSlug}`}
                          target="_blank"
                        >
                          {`Open on ${siteOf(kind).name}`}
                        </MenuItem>
                      )}
                      {base && (
                        <MenuItem
                          href={`https://github.com/${siteOf(kind).repo}/blob/${
                            base.branch
                          }/${base.path}`}
                          target="_blank"
                        >
                          Open on GitHub
                        </MenuItem>
                      )}
                      {base &&
                        !isLive &&
                        online &&
                        title.trim() &&
                        elsewhere(kind).map((to) => (
                          <MenuItem
                            key={to}
                            onAction={() =>
                              leavesBehind(data.current, to)
                                ? setMoving({ to, step: 'asking' })
                                : void move(to)
                            }
                          >
                            {`Move to ${kinds[to].title}`}
                          </MenuItem>
                        ))}
                      {isLive && status === 'changed' && !start.unsure && (
                        <MenuItem
                          onAction={() => takeVersion(baseRef.current!)}
                        >
                          Discard changes
                        </MenuItem>
                      )}
                      {isLive && (
                        <>
                          <MenuSeparator />
                          <MenuItem onAction={() => setUnpublishing(true)}>
                            Unpublish
                          </MenuItem>
                        </>
                      )}
                      {!isLive && (
                        <>
                          {base && <MenuSeparator />}
                          <MenuItem
                            variant="danger"
                            onAction={() => setDeleting(true)}
                          >
                            Delete draft
                          </MenuItem>
                        </>
                      )}
                    </Menu>
                  </MenuTrigger>
                </div>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-2xl px-5 pb-16 md:px-10">
            <p className="text-center text-label text-muted">
              {progress && `${progress} · `}
              {longDate(data.current.date)}
            </p>
            <textarea
              ref={(field) => {
                titleField.current = field
                fit(field)
              }}
              aria-label="Title"
              placeholder="Title"
              rows={1}
              value={title}
              onChange={(event) => {
                editTitle(event.target.value)
                fit(event.target)
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                view.current?.focus()
              }}
              onFocus={() => setInTitle(true)}
              onBlur={() => setInTitle(false)}
              autoFocus={!base && !title}
              enterKeyHint="next"
              autoCapitalize="sentences"
              // The site’s sizes for a note’s title. Its lines are tight, so
              // there’s room below for a descender, which the field would
              // cut off, taken from the space after it. Its address is on the
              // publish screen
              className="mt-4 mb-[calc(1.5rem-0.2em)] block w-full resize-none bg-transparent font-(family-name:--typeface-display) text-[3rem]/[0.9167] font-bold tracking-[-0.03125em] text-ink outline-none pb-[0.2em] [field-sizing:content] placeholder:text-muted md:text-[4rem]/[0.875] lg:text-[5.5rem]/[0.818] lg:tracking-[-0.034em]"
            />

            {problem && (
              <Alert
                tone="danger"
                title="Couldn’t save to GitHub"
                className="mb-6"
                onDismiss={() => setProblem(null)}
              >
                {problem} It’s kept on this device.
              </Alert>
            )}

            {imageProblem && (
              <Alert
                tone="danger"
                title="Couldn’t add the image"
                className="mb-6"
                onDismiss={() => setImageProblem(null)}
              >
                {imageProblem}
              </Alert>
            )}

            {signedOut && (
              <Alert
                tone="warning"
                title="Your sign-in has run out"
                className="mb-6"
                actions={
                  <Button
                    variant="secondary"
                    size="small"
                    onPress={() => {
                      keepLocal()
                      location.reload()
                    }}
                  >
                    Sign in again
                  </Button>
                }
              >
                What you’ve written is kept on this device.
              </Alert>
            )}

            <Editor
              kind={kind}
              initial={start.body}
              viewRef={view}
              onChange={(text) => {
                body.current = text
                changed()
              }}
              onUpdate={onUpdate}
              // Clear of the bar, and on a phone of the space under it
              bottomMargin={() => (isTouch ? 88 : 64)}
              uploadImage={uploadImage}
              onImageProblem={setImageProblem}
            />
            <input
              ref={picker}
              type="file"
              accept={accepted.join(',')}
              multiple
              hidden
              onChange={(event) => {
                const files = [...(event.target.files ?? [])]
                event.target.value = ''
                if (view.current && files.length) {
                  addImages(view.current, files)
                  view.current.focus()
                }
              }}
            />
          </main>
        </div>
        {/* The note fades out at its foot, as it does under the header, and
            over the space under the bar while the keyboard’s down */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-[linear-gradient(to_bottom,transparent,var(--color-ground)_1.5rem)] transition-[height] ${keyboardMotion} ${
            isWriting ? 'h-6' : 'h-[calc(1.5rem+env(safe-area-inset-bottom))]'
          }`}
        />

        <KeyboardBar
          kind={kind}
          view={view.current}
          formats={formats}
          component={component}
          onInsert={openInsert}
          onImage={() => picker.current?.click()}
          onEdit={(found) => openInsert(found.spec, found)}
        />

        <InsertSheet
          isOpen={inserting !== null}
          onOpenChange={(isOpen) => !isOpen && setInserting(null)}
          spec={inserting?.spec ?? null}
          editing={inserting?.editing ?? null}
          onSubmit={submitComponent}
        />

        <UnpublishSheet
          isOpen={unpublishing}
          kind={kind}
          title={title}
          run={unpublish}
          onDone={(result) => published(result, 'unpublish')}
          onConflict={onConflict}
          onClose={() => setUnpublishing(false)}
        />

        <MoveDialog
          moving={moving}
          title={title}
          onMove={(to) => void move(to)}
          onClose={() => setMoving(null)}
        />

        <Modal isOpen={deleting} onOpenChange={setDeleting} isDismissable>
          <Dialog>
            <DialogHeading>Delete ‘{title || 'this draft'}’?</DialogHeading>
            <p className="mt-2 text-body">
              It comes off the drafts branch, and off this device.
            </p>
            <DialogActions>
              <Button variant="secondary" slot="close">
                Cancel
              </Button>
              <Button variant="danger" onPress={deleteNote}>
                Delete draft
              </Button>
            </DialogActions>
          </Dialog>
        </Modal>

        <Modal isOpen={conflict !== undefined} onOpenChange={() => undefined}>
          <Dialog>
            <DialogHeading>
              {conflict
                ? `This ${kind} changed on another device`
                : `This ${kind} was moved or deleted on another device`}
            </DialogHeading>
            <p className="mt-2 text-body">
              {conflict
                ? 'Keep the version here, or take the one from the other device?'
                : 'Keep the version here as a new draft, or let it go?'}
            </p>
            <DialogActions>
              {conflict ? (
                <Button
                  variant="secondary"
                  onPress={() => takeVersion(conflict)}
                >
                  Take the other version
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onPress={() => {
                    setConflict(undefined)
                    clearLocal(key.current)
                    version.current = saved.current
                    goBack()
                  }}
                >
                  Let it go
                </Button>
              )}
              <Button variant="primary" onPress={keepMine}>
                Keep this version
              </Button>
            </DialogActions>
          </Dialog>
        </Modal>
      </div>
    </>
  )
}

// What a draft can be on the other sites
const elsewhere = (kind: Kind) =>
  (Object.keys(sites) as SiteId[])
    .filter((site) => site !== kinds[kind].site)
    .flatMap(kindsOf)

// A long title wraps onto more lines. CSS’s field-sizing does it where the
// browser has it, and this where it hasn’t
function fit(field: HTMLTextAreaElement | null) {
  if (!field || CSS.supports('field-sizing', 'content')) return
  field.style.height = 'auto'
  field.style.height = `${field.scrollHeight}px`
}

// A component that stands on its own goes on lines of its own, with a blank
// line either side, as MDX needs
function insertBlock(view: EditorView, block: string) {
  const { state } = view
  const line = state.doc.lineAt(state.selection.main.head)
  const at = line.text.trim() ? line.to : line.from
  const before = state.sliceDoc(0, at)
  const after = state.sliceDoc(at)
  const lead =
    !before || before.endsWith('\n\n')
      ? ''
      : before.endsWith('\n')
      ? '\n'
      : '\n\n'
  // At the foot of the note, the caret goes on to a new paragraph after it
  const trail = !after
    ? '\n\n'
    : after.startsWith('\n\n')
    ? ''
    : after.startsWith('\n')
    ? '\n'
    : '\n\n'
  const insert = lead + block + trail
  view.dispatch({
    changes: { from: at, insert },
    selection: { anchor: at + insert.length },
    scrollIntoView: true,
  })
}
