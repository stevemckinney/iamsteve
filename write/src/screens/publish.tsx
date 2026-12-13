import {
  ArrowUpRight,
  Checkmark,
  ChevronLeft,
  ChevronRight,
  ExclamationmarkTriangle,
} from '@parchment/loupe/icons'
import { Alert, Button, Link } from '@parchment/loupe/ui'
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { diffWords } from 'diff'
import { Input, TextArea, TextField } from 'react-aria-components'
import type { Note, Proofread, Question, Suggestion } from '../../shared/types'
import { Address } from '../address'
import { api, type ApiError } from '../api'
import { compare, summarise, type Block } from '../changes'
import { checkBody } from '../check'
import { longDate } from '../dates'
import { glass } from '../glass'
import type { Phase } from '../publish-flow'

interface Props {
  view: 'publish' | 'changes'
  // A draft going live, or a live note’s changes
  mode: 'publish' | 'update'
  title: string
  slug: string
  liveSlug: string | null
  summary?: string | null
  body: string
  // The note as it is on the site, for an update
  live: Note | null
  phase: Phase
  online: boolean
  onPublish: (message: string) => void
  // Takes one of Claude’s suggestions into the note
  onFix: (suggestion: Suggestion) => void
  onBack: () => void
  onChanges: () => void
  onDone: () => void
}

type Check =
  | { state: 'checking' }
  | { state: 'ok' }
  | { state: 'problem'; message: string }

// What publishing will do, as a settings screen on iOS lays it out: grouped
// rows, a footer under each, and the one thing to do in a button at the foot.
// It runs the same checks the Worker does first, so a problem shows here
export function PublishScreen(props: Props) {
  const { view, mode, title, body, live, phase } = props
  const [message, setMessage] = useState(
    `${mode === 'update' ? 'Update' : 'Add'} note: ${title}`
  )
  const [check, setCheck] = useState<Check>({ state: 'checking' })
  useEffect(() => {
    let current = true
    checkBody(body).then(
      () => current && setCheck({ state: 'ok' }),
      (error: ApiError) =>
        current &&
        setCheck(
          error.status === 0
            ? { state: 'ok' }
            : { state: 'problem', message: error.message }
        )
    )
    return () => {
      current = false
    }
  }, [body])
  const blocks = useMemo(
    () => (live ? compare(live.body, body) : []),
    [live, body]
  )

  const busy = phase.name === 'merging'
  const done = phase.name === 'live'
  return (
    <div className="min-h-dvh">
      <header className="pointer-events-none sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto grid max-w-3xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 md:px-6">
          <Button
            variant="ghost"
            aria-label={
              view === 'changes' ? 'Publish' : done ? 'Notes' : 'Note'
            }
            isDisabled={busy}
            onPress={view === 'publish' && done ? props.onDone : props.onBack}
            className={`size-11 rounded-full px-0 ${glass}`}
          >
            <ChevronLeft />
          </Button>
          <h1
            className="text-control font-semibold text-ink"
            aria-live="polite"
          >
            {view === 'changes'
              ? 'Changes'
              : done
              ? mode === 'update'
                ? 'Updated'
                : 'Published'
              : mode === 'update'
              ? 'Publish changes'
              : 'Publish'}
          </h1>
        </div>
      </header>
      {view === 'changes' ? (
        <Changes blocks={blocks} />
      ) : (
        <Summary
          {...props}
          blocks={blocks}
          check={check}
          message={message}
          onMessage={setMessage}
        />
      )}
    </div>
  )
}

function Summary({
  mode,
  title,
  slug,
  liveSlug,
  summary,
  body,
  live,
  phase,
  online,
  blocks,
  check,
  message,
  onMessage,
  onPublish,
  onFix,
  onChanges,
}: Props & {
  blocks: Block[]
  check: Check
  message: string
  onMessage: (message: string) => void
}) {
  const messageId = useId()
  const started = phase.name !== 'ready' && phase.name !== 'offline'
  const moved = mode === 'update' && !!liveSlug && slug !== liveSlug
  const words = body.split(/\s+/).filter((word) => /\w/.test(word)).length
  const counts = summarise(blocks)
  const was = live?.data
  const url =
    'result' in phase ? phase.result.url : `https://iamsteve.me/notes/${slug}`

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-7 px-4 pt-3 pb-36">
      {check.state === 'problem' && phase.name === 'ready' && (
        <Alert tone="danger">{check.message}</Alert>
      )}
      {phase.name === 'error' && (
        <Alert tone="danger">{phase.error.message}</Alert>
      )}
      {'result' in phase && phase.result.warning && (
        <Alert tone="warning">{phase.result.warning}</Alert>
      )}

      <Group>
        <Row>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-(family-name:--typeface-display) text-body font-semibold text-ink">
              {title}
            </span>
            {phase.name === 'live' ? (
              <Link
                href={url}
                target="_blank"
                className="[--link-underline-offset:0.25em]"
              >
                <Address slug={slug} />
                <ArrowUpRight className="ms-1 inline-block align-[-0.2em] text-muted" />
              </Link>
            ) : (
              <Address slug={slug} />
            )}
          </div>
        </Row>
        {moved && (
          <Row>
            <span className="flex gap-2 text-label text-ink">
              <ExclamationmarkTriangle className="mt-0.5 shrink-0 text-danger" />
              The address changes from {liveSlug}, so links to the old one stop
              working.
            </span>
          </Row>
        )}
        <Row label="Summary">
          <span
            className={`line-clamp-2 text-end ${summary ? '' : 'text-muted'}`}
          >
            {summary || 'None'}
          </span>
        </Row>
        <Row label="Words">
          <span className="text-muted tabular-nums">
            {words.toLocaleString('en-GB')}
          </span>
        </Row>
        <Row label="Date">
          <span className="text-muted">
            {mode === 'update' && was ? longDate(was.date) : 'Today'}
          </span>
        </Row>
      </Group>

      {mode === 'update' && was && (
        <Group header="Changes">
          {was.title !== title && (
            <Row label="Title" was={was.title}>
              <span className="text-end">{title}</span>
            </Row>
          )}
          {(was.summary ?? '') !== (summary ?? '') && (
            <Row label="Summary" was={was.summary || 'None'}>
              <span className="line-clamp-2 text-end">{summary || 'None'}</span>
            </Row>
          )}
          {blocks.length ? (
            <button
              type="button"
              onClick={onChanges}
              className="flex min-h-11 w-full items-center justify-between gap-4 px-4 py-2.5 text-start text-body outline-ink focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
              <span>Text</span>
              <span className="flex items-center gap-1 text-muted">
                {[
                  counts.edited && `${counts.edited} edited`,
                  counts.added && `${counts.added} added`,
                  counts.removed && `${counts.removed} removed`,
                ]
                  .filter(Boolean)
                  .join(', ')}
                <ChevronRight />
              </span>
            </button>
          ) : (
            <Row label="Text">
              <span className="text-muted">No changes</span>
            </Row>
          )}
        </Group>
      )}

      {!started && <Proofreading {...{ title, summary, body, onFix }} />}

      <Group
        header={<span id={messageId}>Commit message</span>}
        footer={
          mode === 'update'
            ? 'Updates the note on main through a pull request.'
            : 'Adds the note to main through a pull request, and takes it off the drafts branch.'
        }
      >
        <TextField
          aria-labelledby={messageId}
          value={message}
          onChange={onMessage}
          isReadOnly={started}
          className="flex"
        >
          <Input
            enterKeyHint="done"
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            className="min-h-11 w-full bg-transparent px-4 py-2.5 text-[16px] text-ink outline-none read-only:text-muted"
          />
        </TextField>
      </Group>

      {started && <Progress phase={phase} />}

      <Foot
        mode={mode}
        phase={phase}
        check={check}
        online={online}
        url={url}
        onPublish={() => onPublish(message.trim())}
      />
    </main>
  )
}

type Reading =
  | { state: 'idle' | 'reading' }
  | { state: 'read'; suggestions: Suggestion[] }
  | { state: 'failed'; message: string }

// Claude reads the note for slips before it goes out, only when asked, as
// each read costs a little. Each suggestion is taken or left one at a time
function Proofreading({
  title,
  summary,
  body,
  onFix,
}: Pick<Props, 'title' | 'summary' | 'body' | 'onFix'>) {
  const [reading, setReading] = useState<Reading>({ state: 'idle' })
  const [left, setLeft] = useState<Suggestion[]>([])

  async function read() {
    setReading({ state: 'reading' })
    try {
      const { suggestions } = await api.proofread({ title, summary, body })
      setReading({ state: 'read', suggestions })
    } catch (error) {
      setReading({ state: 'failed', message: (error as ApiError).message })
    }
  }

  // Asked about, Claude makes the change again, for the same original text
  function revise(item: Suggestion, replacement: string) {
    setReading((current) =>
      current.state === 'read'
        ? {
            ...current,
            suggestions: current.suggestions.map((each) =>
              each === item ? { ...item, replacement } : each
            ),
          }
        : current
    )
  }

  // Gone once taken, left, or written over since
  const fields = { title, summary: summary ?? '', body }
  const open =
    reading.state === 'read'
      ? reading.suggestions.filter(
          (item) =>
            !left.includes(item) && fields[item.field].includes(item.original)
        )
      : []

  return (
    <Group
      header="Proofreading"
      footer={
        reading.state === 'idle'
          ? 'Claude checks the spelling, grammar and punctuation, in British English.'
          : undefined
      }
    >
      {reading.state === 'idle' && (
        <button
          type="button"
          onClick={read}
          className="flex min-h-11 w-full items-center px-4 py-2.5 text-start text-body font-medium text-ink outline-ink focus-visible:outline-2 focus-visible:-outline-offset-2"
        >
          Proofread with Claude
        </button>
      )}
      {reading.state === 'reading' && (
        <div className="flex min-h-11 items-center gap-3 px-4 py-2.5 text-body text-muted">
          <Spinner />
          Reading it through
        </div>
      )}
      {reading.state === 'failed' && (
        <div className="flex min-h-11 items-center justify-between gap-4 px-4 py-2.5 text-body">
          <span className="flex gap-2">
            <ExclamationmarkTriangle className="mt-0.5 shrink-0 text-danger" />
            {reading.message}
          </span>
          <Button variant="secondary" size="small" shape="full" onPress={read}>
            Try again
          </Button>
        </div>
      )}
      {reading.state === 'read' &&
        (open.length ? (
          open.map((item) => (
            <Suggested
              key={`${item.field}${item.original}`}
              item={item}
              note={{ title, summary, body }}
              onFix={() => onFix(item)}
              onIgnore={() => setLeft((current) => [...current, item])}
              onRevise={(replacement) => revise(item, replacement)}
            />
          ))
        ) : (
          <div className="flex min-h-11 items-center gap-3 px-4 py-2.5 text-body">
            <Checkmark className="text-code-add-edge" />
            {reading.suggestions.length ? 'All looked at' : 'Nothing to fix'}
          </div>
        ))}
    </Group>
  )
}

// One of Claude’s suggestions, to take, leave or ask about. Asked, Claude
// answers under it and makes the change again, which Fix then takes
export function Suggested({
  item,
  note,
  onFix,
  onIgnore,
  onRevise,
}: {
  item: Suggestion
  note: Proofread
  onFix: () => void
  onIgnore: () => void
  onRevise: (replacement: string) => void
}) {
  const [thread, setThread] = useState<Question['thread']>([])
  // The question being written, or null before Ask is pressed
  const [question, setQuestion] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const answer = thread.at(-1)?.answer

  async function ask() {
    const text = question?.trim()
    if (!text || asking) return
    setAsking(true)
    setProblem(null)
    try {
      const reply = await api.ask({
        ...note,
        suggestion: item,
        thread,
        question: text,
      })
      setThread(
        [...thread, { question: text, answer: reply.answer }].slice(-10)
      )
      setQuestion(null)
      onRevise(reply.replacement)
    } catch (error) {
      setProblem((error as ApiError).message)
    } finally {
      setAsking(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <span className="text-label text-muted">
        {item.reason}
        {item.field !== 'body' &&
          `, in the ${item.field === 'title' ? 'title' : 'summary'}`}
      </span>
      <p className="text-body text-ink">
        {diffWords(item.original, item.replacement).map((part, i) =>
          part.added ? (
            <ins key={i} className={`${word} bg-code-add no-underline`}>
              {part.value}
            </ins>
          ) : part.removed ? (
            <del
              key={i}
              className={`${word} bg-code-remove text-muted line-through me-1`}
            >
              {part.value}
            </del>
          ) : (
            <span key={i}>{part.value}</span>
          )
        )}
      </p>
      {answer && <p className="text-body text-muted">{answer}</p>}
      {question !== null && (
        <TextField
          aria-label="Ask Claude about this change"
          value={question}
          onChange={setQuestion}
          isReadOnly={asking}
          autoFocus
          className="flex"
        >
          <TextArea
            rows={3}
            enterKeyHint="send"
            placeholder="Ask about this change"
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey) return
              event.preventDefault()
              void ask()
            }}
            className="w-full resize-none rounded-lg bg-ground px-3 py-2 text-[16px] text-ink outline-ink [field-sizing:content] placeholder:text-muted focus-visible:outline-2 read-only:text-muted"
          />
        </TextField>
      )}
      {problem && <p className="text-label text-danger">{problem}</p>}
      {question !== null ? (
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            size="small"
            shape="full"
            onPress={() => {
              setQuestion(null)
              setProblem(null)
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="small"
            shape="full"
            isPending={asking}
            isDisabled={!question.trim()}
            onPress={ask}
          >
            Ask
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="small"
            shape="full"
            onPress={() => setQuestion('')}
          >
            Ask
          </Button>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="small"
              shape="full"
              onPress={onIgnore}
            >
              Ignore
            </Button>
            {/* Claude can answer that it should stay as written */}
            {item.replacement !== item.original && (
              <Button
                variant="primary"
                size="small"
                shape="full"
                onPress={onFix}
              >
                Fix
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

type Step = 'waiting' | 'working' | 'done' | 'failed'

export function Progress({ phase }: { phase: Phase }) {
  const steps: Record<string, [Step, Step, Step]> = {
    merging: ['working', 'waiting', 'waiting'],
    deploying: ['done', 'working', 'waiting'],
    slow: ['done', 'working', 'waiting'],
    live: ['done', 'done', 'done'],
    failed: ['done', 'failed', 'waiting'],
    error: ['failed', 'waiting', 'waiting'],
  }
  const [merge, deploy, live] = steps[phase.name] ?? steps.merging
  const pr = 'result' in phase ? phase.result.pr : undefined
  return (
    <Group
      footer={
        phase.name === 'deploying'
          ? 'You can leave now. The site changes once Vercel’s done.'
          : phase.name === 'slow'
          ? 'Vercel’s taking longer than usual. The site changes once it’s done.'
          : phase.name === 'failed'
          ? 'The pull request merged, but the site didn’t build.'
          : undefined
      }
    >
      <ProgressRow step={merge}>
        Merged into main
        {pr && (
          <Link
            href={pr.url}
            target="_blank"
            className="ms-auto [--link-underline:transparent] text-label text-muted"
          >
            #{pr.number}
          </Link>
        )}
      </ProgressRow>
      <ProgressRow step={deploy}>
        Built by Vercel
        {phase.name === 'failed' && phase.logs && (
          <Link
            href={phase.logs}
            target="_blank"
            className="ms-auto text-label"
          >
            Build log
          </Link>
        )}
      </ProgressRow>
      <ProgressRow step={live}>Live on iamsteve.me</ProgressRow>
    </Group>
  )
}

function ProgressRow({ step, children }: { step: Step; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-3 px-4 py-2.5 text-body">
      <span className="grid size-5 shrink-0 place-items-center">
        {step === 'done' ? (
          <Checkmark className="animate-[enter_200ms_cubic-bezier(.32,.72,0,1)] text-code-add-edge motion-reduce:animate-none" />
        ) : step === 'failed' ? (
          <ExclamationmarkTriangle className="text-danger" />
        ) : step === 'working' ? (
          <Spinner />
        ) : (
          <span className="size-2 rounded-full bg-bleed/16" />
        )}
      </span>
      <span
        className={`flex flex-1 items-center gap-2 ${
          step === 'waiting' ? 'text-muted' : ''
        }`}
      >
        {children}
      </span>
    </div>
  )
}

function Spinner() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-4 animate-spin text-muted motion-reduce:animate-none"
      aria-hidden
    >
      <circle
        cx="10"
        cy="10"
        r="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="30 60"
      />
    </svg>
  )
}

// The one thing to do, pinned above the home indicator as iOS pins it
function Foot({
  mode,
  phase,
  check,
  online,
  url,
  onPublish,
}: {
  mode: Props['mode']
  phase: Phase
  check: Check
  online: boolean
  url: string
  onPublish: () => void
}) {
  const action = mode === 'update' ? 'Publish changes' : 'Publish'
  let button: ReactNode
  let note: string | undefined
  if (phase.name === 'live') {
    button = (
      <Button
        variant="primary"
        onPress={() => window.open(url, '_blank')}
        shape="full"
        className={wide}
      >
        View on iamsteve.me
      </Button>
    )
  } else if (phase.name === 'failed' && phase.logs) {
    button = (
      <Button
        variant="secondary"
        onPress={() => window.open(phase.logs, '_blank')}
        shape="full"
        className={wide}
      >
        See the build log
      </Button>
    )
  } else if (phase.name === 'error' && phase.error.status === 401) {
    button = (
      <Button
        variant="primary"
        onPress={() => location.reload()}
        shape="full"
        className={wide}
      >
        Sign in again
      </Button>
    )
  } else {
    const working = ['merging', 'deploying', 'slow'].includes(phase.name)
    const offline = !online || phase.name === 'offline'
    const retry = phase.name === 'error' && phase.error.status >= 500
    const blocked =
      offline || check.state === 'problem' || (phase.name === 'error' && !retry)
    if (offline) note = 'Publishing needs a connection.'
    button = (
      <Button
        variant="primary"
        isPending={working || check.state === 'checking'}
        isDisabled={blocked}
        onPress={onPublish}
        shape="full"
        className={wide}
      >
        {retry ? 'Try again' : action}
      </Button>
    )
  }
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-linear-to-t from-ground from-60% to-transparent pt-8 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto mx-auto flex max-w-xl flex-col gap-2 px-4">
        {note && <p className="text-center text-label text-muted">{note}</p>}
        {button}
      </div>
    </div>
  )
}

const wide = 'h-12 w-full rounded-full text-body'

export function Group({
  header,
  footer,
  children,
}: {
  header?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      {header && (
        <h2 className="px-4 pb-1.5 text-label text-muted">{header}</h2>
      )}
      <div className="divide-y divide-bleed/8 overflow-hidden rounded-xl bg-overlay shadow-[0_0_0_.5px_var(--color-scrim)]">
        {children}
      </div>
      {footer && <p className="px-4 pt-1.5 text-label text-muted">{footer}</p>}
    </section>
  )
}

// A label and its value, or a value that changed, as Was under the label
export function Row({
  label,
  was,
  children,
}: {
  label?: string
  was?: string
  children?: ReactNode
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-4 py-2.5 text-body">
      {label && (
        <span className="flex shrink-0 flex-col">
          {label}
          {was !== undefined && (
            <span className="text-label text-muted">
              Was <span className="line-through">{was}</span>
            </span>
          )}
        </span>
      )}
      {children}
    </div>
  )
}

// As Loupe draws a diff: a paragraph in or out is a band the width of the
// screen, square, with an edge down its start, and the hatching Loupe gives a
// removed line. A word in or out is marked where it sits
const band = '-mx-5 border-s-3 px-5 py-2'
const hatch =
  'bg-[repeating-linear-gradient(-45deg,color-mix(in_oklch,var(--color-code-remove-edge)_8%,transparent)_0_1px,transparent_1px_10%)] bg-size-[1lh_1lh]'
const word = '-mx-0.5 rounded-sm px-0.5'

// What changed in the text, as it reads: no gutters or monospace. Each run of
// changes stands apart, with a line either side for where it is, and each
// changed paragraph says how it changed
export function Changes({ blocks }: { blocks: Block[] }) {
  const runs: Block[][] = [[]]
  for (const block of blocks) {
    if (block.kind === 'folded') runs.push([block], [])
    else runs[runs.length - 1].push(block)
  }
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-5 pt-3 pb-16 text-body text-ink">
      {runs
        .filter((run) => run.length)
        .map((run, i) =>
          run[0].kind === 'folded' ? (
            <p
              key={i}
              className="flex items-center gap-3 py-6 text-label text-muted before:h-px before:flex-1 before:bg-bleed/12 after:h-px after:flex-1 after:bg-bleed/12"
            >
              {run[0].count} unchanged{' '}
              {run[0].count === 1 ? 'paragraph' : 'paragraphs'}
            </p>
          ) : (
            <section key={i} className="flex flex-col gap-3">
              {run.map((block, j) => (
                <Paragraph key={j} block={block} />
              ))}
            </section>
          )
        )}
    </main>
  )
}

function Paragraph({ block }: { block: Block }) {
  switch (block.kind) {
    case 'same':
      return <p className="line-clamp-2 text-muted">{block.text}</p>
    case 'added':
      return (
        <div className={`${band} border-code-add-edge bg-code-add`}>
          <Kind>Added</Kind>
          <p>{block.text}</p>
        </div>
      )
    case 'removed':
      return (
        <div
          className={`${band} ${hatch} border-code-remove-edge bg-code-remove`}
        >
          <Kind>Removed</Kind>
          <p className="text-muted line-through">{block.text}</p>
        </div>
      )
    case 'edited':
      return (
        <div className={`${band} border-bleed/24`}>
          <Kind>Edited</Kind>
          <p>
            {block.parts.map((part, j) =>
              part.change === 'added' ? (
                <ins key={j} className={`${word} bg-code-add no-underline`}>
                  {part.text}
                </ins>
              ) : part.change === 'removed' ? (
                <del
                  key={j}
                  className={`${word} bg-code-remove text-muted line-through`}
                >
                  {part.text}
                </del>
              ) : (
                <span key={j}>{part.text}</span>
              )
            )}
          </p>
        </div>
      )
    default:
      return null
  }
}

function Kind({ children }: { children: string }) {
  return <p className="mb-0.5 text-label text-muted">{children}</p>
}
