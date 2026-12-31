import {
  Alert,
  Button,
  DialogActions,
  DialogHeading,
  Drawer,
  Link,
  ProgressBar,
} from '@parchment/loupe/ui'
import { siteOf, type Kind } from '../shared/kinds'
import type { Note } from '../shared/types'
import type { Published } from './api'
import { usePublish, type Phase } from './publish-flow'

interface Props {
  isOpen: boolean
  kind: Kind
  title: string
  // Takes the note off the site when confirmed
  run: () => Promise<Published>
  onDone: (result: Published) => void
  onConflict: (current: Note | null) => void
  onClose: () => void
}

// Unpublishing has nothing to look over, so it asks in a sheet. Publishing
// has a screen of its own
export function UnpublishSheet({ isOpen, onClose, ...props }: Props) {
  return (
    <Drawer
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      position="bottom"
      aria-label="Unpublish"
    >
      {/* Kept as it slides away, as a sheet that empties as it goes stops
          short of closing on a phone */}
      <Flow onClose={onClose} {...props} />
    </Drawer>
  )
}

function Flow({
  kind,
  title,
  run,
  onDone,
  onConflict,
  onClose,
}: Omit<Props, 'isOpen'>) {
  const { phase, start } = usePublish({
    onDone,
    onConflict: (current) => {
      onClose()
      onConflict(current)
    },
  })
  return (
    <UnpublishSteps
      kind={kind}
      title={title}
      phase={phase}
      onStart={() => start(run)}
      onClose={onClose}
    />
  )
}

// What the sheet says at each step of unpublishing
export function UnpublishSteps({
  kind,
  title,
  phase,
  onStart,
  onClose,
}: {
  kind: Kind
  title: string
  phase: Phase
  onStart: () => void
  onClose: () => void
}) {
  const { name, host } = siteOf(kind)
  const offline = phase.name === 'offline' || !navigator.onLine

  if (offline) {
    return (
      <>
        <DialogHeading>You’re offline</DialogHeading>
        <p className="mt-2 text-body text-muted">
          Unpublishing needs a connection. What you’ve written is kept on this
          device until then.
        </p>
        <DialogActions>
          <Button variant="secondary" onPress={onClose}>
            Close
          </Button>
        </DialogActions>
      </>
    )
  }

  if (phase.name === 'ready') {
    return (
      <>
        <DialogHeading>Unpublish ‘{title}’?</DialogHeading>
        <p className="mt-3 text-body text-muted">
          It comes off {name} and goes back to your drafts.
        </p>
        <DialogActions>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onPress={onStart} autoFocus>
            Unpublish
          </Button>
        </DialogActions>
      </>
    )
  }

  if (phase.name === 'error') {
    const { status, message } = phase.error
    return (
      <>
        <DialogHeading>Couldn’t unpublish it</DialogHeading>
        <Alert tone="danger" className="mt-4">
          {message}
        </Alert>
        <DialogActions>
          <Button variant="secondary" onPress={onClose}>
            Close
          </Button>
          {/* The same note sent again gets the same answer, unless it was a
              sign-in or a problem at GitHub’s end */}
          {status === 401 ? (
            <Button variant="primary" onPress={() => location.reload()}>
              Sign in again
            </Button>
          ) : (
            status >= 500 && (
              <Button variant="primary" onPress={onStart}>
                Try again
              </Button>
            )
          )}
        </DialogActions>
      </>
    )
  }

  const pr = 'result' in phase ? phase.result.pr : null
  return (
    <>
      <DialogHeading>
        {phase.name === 'live'
          ? 'Off the site'
          : phase.name === 'failed'
          ? `${host}’s deploy failed`
          : phase.name === 'slow'
          ? 'Still deploying'
          : 'Unpublishing'}
      </DialogHeading>
      <div className="mt-4 flex flex-col gap-4">
        {(phase.name === 'merging' || phase.name === 'deploying') && (
          <ProgressBar
            isIndeterminate
            label={
              phase.name === 'merging'
                ? 'Merging a pull request into main'
                : `${host} is deploying it`
            }
          />
        )}
        {phase.name === 'live' && (
          <p className="text-body text-muted">It’s back in your drafts.</p>
        )}
        {phase.name === 'slow' && (
          <p className="text-body text-muted">
            {host}’s taking longer than usual. The site changes once it’s done.
          </p>
        )}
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
      </div>
      <DialogActions>
        {phase.name !== 'merging' && (
          <Button
            variant={phase.name === 'deploying' ? 'secondary' : 'primary'}
            onPress={onClose}
          >
            {phase.name === 'deploying' ? 'Close' : 'Done'}
          </Button>
        )}
      </DialogActions>
    </>
  )
}
