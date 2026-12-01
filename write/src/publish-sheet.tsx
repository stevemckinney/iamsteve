import { ArrowUpRight } from '@parchment/loupe/icons'
import {
  Alert,
  Button,
  DialogActions,
  DialogHeading,
  Drawer,
  Link,
  ProgressBar,
} from '@parchment/loupe/ui'
import { useRef, useState } from 'react'
import { Address } from './address'
import { api, ApiError, type Published } from './api'

export type PublishMode = 'publish' | 'update' | 'unpublish'

interface Props {
  mode: PublishMode | null
  title: string
  slug: string
  // Sends the note as it is when confirmed
  run: (mode: PublishMode) => Promise<Published>
  // The note’s new home, as soon as the pull request has merged
  onDone: (result: Published, mode: PublishMode) => void
  onClose: () => void
}

type Phase =
  | { name: 'confirm' }
  | { name: 'merging' }
  | { name: 'deploying' | 'live'; result: Published }
  | { name: 'failed'; result: Published; logs?: string }
  | { name: 'error'; message: string }
  | { name: 'offline' }

export function PublishSheet({ mode, onClose, ...props }: Props) {
  return (
    <Drawer
      isOpen={mode !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      position="bottom"
      aria-label={mode === 'unpublish' ? 'Unpublish' : 'Publish'}
    >
      {mode && <Flow mode={mode} onClose={onClose} {...props} />}
    </Drawer>
  )
}

function Flow({
  mode,
  title,
  slug,
  run,
  onDone,
  onClose,
}: Props & { mode: PublishMode }) {
  // Publishing needs GitHub, so without a connection it says so from the start
  const [phase, setPhase] = useState<Phase>(() =>
    navigator.onLine ? { name: 'confirm' } : { name: 'offline' }
  )
  const watching = useRef(true)
  const close = () => {
    watching.current = false
    onClose()
  }

  async function confirm() {
    setPhase({ name: 'merging' })
    let result: Published
    try {
      result = await run(mode)
    } catch (error) {
      setPhase(
        error instanceof ApiError && error.status === 0
          ? { name: 'offline' }
          : {
              name: 'error',
              message: error instanceof Error ? error.message : String(error),
            }
      )
      return
    }
    onDone(result, mode)
    setPhase({ name: 'deploying', result })
    // Vercel builds main once the merge lands, and reports back to GitHub
    for (let tries = 0; tries < 120 && watching.current; tries++) {
      await new Promise((resolve) => setTimeout(resolve, 3000))
      const deploy = await api.deploy(result.commit).catch(() => null)
      if (deploy?.state === 'live') return setPhase({ name: 'live', result })
      if (deploy?.state === 'failed')
        return setPhase({ name: 'failed', result, logs: deploy.url })
    }
  }

  if (phase.name === 'offline') {
    return (
      <>
        <DialogHeading>You’re offline</DialogHeading>
        <p className="mt-2 text-body text-muted">
          {mode === 'unpublish' ? 'Unpublishing' : 'Publishing'} needs a
          connection. What you’ve written is kept on this device until then.
        </p>
        <DialogActions>
          <Button variant="secondary" onPress={close}>
            Close
          </Button>
        </DialogActions>
      </>
    )
  }

  if (phase.name === 'confirm') {
    const copy = {
      publish: {
        heading: `Publish ‘${title}’?`,
        text: 'It goes live there once Vercel has deployed it, usually in a minute or two.',
        action: 'Publish',
      },
      update: {
        heading: 'Publish your changes?',
        text: 'They go live there once Vercel has deployed them.',
        action: 'Publish changes',
      },
      unpublish: {
        heading: `Unpublish ‘${title}’?`,
        text: 'It comes off iamsteve.me and goes back to your drafts.',
        action: 'Unpublish',
      },
    }[mode]
    return (
      <>
        <DialogHeading>{copy.heading}</DialogHeading>
        <div className="mt-3 flex flex-col gap-1.5">
          {mode !== 'unpublish' && (
            <p className="text-label">
              <Address slug={slug} />
            </p>
          )}
          <p className="text-body text-muted">{copy.text}</p>
        </div>
        <DialogActions>
          <Button variant="secondary" onPress={close}>
            Cancel
          </Button>
          <Button variant="primary" onPress={confirm} autoFocus>
            {copy.action}
          </Button>
        </DialogActions>
      </>
    )
  }

  if (phase.name === 'error') {
    return (
      <>
        <DialogHeading>
          {mode === 'unpublish'
            ? 'Couldn’t unpublish it'
            : 'Couldn’t publish it'}
        </DialogHeading>
        <Alert tone="danger" className="mt-4">
          {phase.message}
        </Alert>
        <DialogActions>
          <Button variant="secondary" onPress={close}>
            Close
          </Button>
          <Button variant="primary" onPress={confirm}>
            Try again
          </Button>
        </DialogActions>
      </>
    )
  }

  const gone = mode === 'unpublish'
  const pr = 'result' in phase ? phase.result.pr : null
  return (
    <>
      <DialogHeading>
        {phase.name === 'live'
          ? gone
            ? 'Off the site'
            : 'Live'
          : phase.name === 'failed'
          ? 'Vercel’s deploy failed'
          : gone
          ? 'Unpublishing'
          : 'Publishing'}
      </DialogHeading>
      <div className="mt-4 flex flex-col gap-4">
        {(phase.name === 'merging' || phase.name === 'deploying') && (
          <ProgressBar
            isIndeterminate
            label={
              phase.name === 'merging'
                ? 'Merging a pull request into main'
                : 'Vercel is deploying it'
            }
          />
        )}
        {phase.name === 'live' &&
          (gone ? (
            <p className="text-body text-muted">It’s back in your drafts.</p>
          ) : (
            <Link
              href={phase.result.url}
              target="_blank"
              className="self-start [--link-underline-offset:0.25em]"
            >
              <Address slug={slug} />
              <ArrowUpRight className="ms-1 inline-block align-[-0.2em] text-muted" />
            </Link>
          ))}
        {phase.name === 'failed' && (
          <Alert tone="danger">
            The pull request merged, but the site didn’t build.{' '}
            {phase.logs && (
              <Link href={phase.logs} target="_blank">
                See the build log
              </Link>
            )}
          </Alert>
        )}
        {pr && (
          <Link
            href={pr.url}
            target="_blank"
            className="[--link-underline:transparent] text-label text-muted"
          >
            Pull request #{pr.number}
          </Link>
        )}
        {phase.name !== 'merging' &&
          'result' in phase &&
          phase.result.warning && (
            <Alert tone="warning">{phase.result.warning}</Alert>
          )}
      </div>
      <DialogActions>
        {phase.name !== 'merging' && (
          <Button
            variant={phase.name === 'deploying' ? 'secondary' : 'primary'}
            onPress={close}
          >
            {phase.name === 'deploying' ? 'Close' : 'Done'}
          </Button>
        )}
      </DialogActions>
    </>
  )
}
