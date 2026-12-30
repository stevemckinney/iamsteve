import { Plus } from '@parchment/loupe/icons'
import {
  Alert,
  Button,
  GridList,
  GridListHeader,
  GridListItem,
  GridListSection,
  Status,
} from '@parchment/loupe/ui'
import { useEffect } from 'react'
import { Link as AriaLink } from 'react-aria-components'
import { kindOf, kinds, kindsOf, type Kind } from '../../shared/kinds'
import type { Note, Post } from '../../shared/types'
import { shortDate } from '../dates'
import { localDrafts, readLocal, type Local } from '../local'
import { MovedAlert } from '../moved'
import { useOnline } from '../offline'
import { navigate, openNote, switchTo } from '../router'
import { addressOf, listOf, newAddress } from '../routes'
import { SiteMenu } from '../site-menu'
import { currentList, loadNotes, loadPosts, useNotes } from '../store'

export interface Row {
  id: string
  address: string
  title: string
  date: string
  preview: string
  note?: string
}

export function Notes({ kind }: { kind: Kind }) {
  const { site, title } = kinds[kind]
  const { list, posts, ...errors } = useNotes(site)
  const isBlog = kind === 'post'
  const error = errors.error ?? (isBlog ? errors.postsError : null)
  const online = useOnline()
  const unsaved = localDrafts(kind)
  const published: (Note | Post)[] | undefined = isBlog
    ? posts ?? undefined
    : list?.live

  // From GitHub, only once they’re looked at.
  useEffect(() => {
    if (!currentList(site)) void loadNotes(site)
  }, [site])
  useEffect(() => {
    if (isBlog) void loadPosts()
  }, [isBlog])

  // A copy here holds edits that haven’t reached GitHub. If GitHub’s changed
  // since it was taken, the note asks which to keep when it opens
  const row = (note: Note | Post): Row => {
    const local = readLocal(note.path)
    return {
      id: note.path,
      address: addressOf(note),
      title: (local ? local.data.title : note.data.title) || 'Untitled',
      date: shortDate(local ? local.edited : note.data.date),
      preview: local
        ? firstLine(local.body)
        : 'body' in note && !(isBlog && note.branch === 'main')
        ? firstLine(note.body)
        : note.data.summary ?? '',
      note: !local
        ? undefined
        : local.base?.sha !== note.sha
        ? 'Changed on two devices'
        : note.branch === 'main'
        ? 'Changes not published'
        : 'Changes on this device',
    }
  }
  const localRow = (local: Local): Row => ({
    id: local.key,
    address: `/${local.key}`,
    title: local.data.title || 'Untitled',
    date: shortDate(local.edited),
    preview: firstLine(local.body),
    note: 'On this device',
  })

  // Offline, the list it last loaded shows, so this only comes up without one
  const problem = !error
    ? null
    : error.status === 401
    ? {
        tone: 'warning' as const,
        title: 'Your sign-in has run out',
        text: 'What you’ve written is kept on this device.',
      }
    : error.status === 0
    ? {
        tone: 'warning' as const,
        title: 'You’re offline',
        text: `New ${kind}s stay on this device until you’re back.`,
      }
    : {
        tone: 'danger' as const,
        title: `Couldn’t load your ${kind}s`,
        text: error.message,
      }

  const drafts = [
    ...unsaved.map(localRow),
    ...(list?.drafts ?? [])
      .filter((note) => kindOf(note.path) === kind)
      .map(row),
  ]
  const live = (published ?? []).map(row)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-[max(env(safe-area-inset-bottom),2rem)] md:px-10">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <SiteMenu site={site} />
          {/* The title of each list is the way to the other */}
          <nav aria-label="Lists" className="flex items-center gap-3">
            {kindsOf(site).map((each) =>
              each === kind ? (
                <h1 key={each} className="text-title">
                  {title}
                </h1>
              ) : (
                <AriaLink
                  key={each}
                  onPress={() => switchTo(listOf[each])}
                  className="relative cursor-pointer rounded text-title text-muted outline-ink before:absolute before:-inset-x-1.5 before:-inset-y-2 data-hovered:text-ink data-focus-visible:outline-2 data-focus-visible:outline-offset-4"
                >
                  {kinds[each].title}
                </AriaLink>
              )
            )}
          </nav>
          {!online && <Status variant="badge">Offline</Status>}
        </div>
        <Button
          variant="primary"
          shape="full"
          aria-label={`New ${kind}`}
          onPress={() => navigate(newAddress(kind))}
        >
          <Plus />
        </Button>
      </header>

      {problem && (
        <Alert
          tone={problem.tone}
          title={problem.title}
          actions={
            <Button
              variant="secondary"
              size="small"
              onPress={() =>
                error?.status === 401
                  ? location.reload()
                  : Promise.all([loadNotes(site), isBlog && loadPosts()])
              }
            >
              {error?.status === 401 ? 'Sign in again' : 'Try again'}
            </Button>
          }
        >
          {problem.text}
        </Alert>
      )}
      {!problem && <MovedAlert />}

      {drafts.length + live.length > 0 && (
        <GridList
          key={kind}
          aria-label={title}
          onAction={(key) => openNote(String(key))}
          className="-mx-3 [--grid-list-item-padding-y:calc(var(--spacing)*2.5)]"
        >
          {drafts.length > 0 && (
            <GridListSection>
              <GridListHeader>Drafts</GridListHeader>
              {drafts.map((item) => (
                <Item key={item.id} row={item} />
              ))}
            </GridListSection>
          )}
          {live.length > 0 && (
            <GridListSection>
              <GridListHeader>Published</GridListHeader>
              {live.map((item) => (
                <Item key={item.id} row={item} />
              ))}
            </GridListSection>
          )}
        </GridList>
      )}
    </main>
  )
}

export function Item({ row }: { row: Row }) {
  return (
    <GridListItem id={row.address} textValue={row.title}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-body font-(--weight-medium)">
          {row.title}
        </span>
        <span className="flex min-w-0 gap-2 text-label text-muted">
          <span className="shrink-0 tabular-nums">{row.note ?? row.date}</span>
          <span className="truncate">{row.preview}</span>
        </span>
      </div>
    </GridListItem>
  )
}

// The first words of a note, without its markdown
function firstLine(body: string) {
  const line =
    body
      .split('\n')
      .find((text) => text.trim() && !/^\s*(<|```|---)/.test(text)) ?? ''
  return line
    .replace(/^#+\s+|^>\s+|^[-*+]\s+|^\d+\.\s+/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`]/g, '')
    .trim()
}
