import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogHeading,
  Modal,
  ProgressBar,
} from '@parchment/loupe/ui'
import { kinds, siteOf, type Kind } from '../shared/kinds'

export type Moving =
  | { to: Kind; step: 'asking' | 'moving' }
  | { to: Kind; step: 'failed'; message: string }

// Moving a draft to another site. It only asks first when there’s something
// that wouldn’t go with it
export function MoveDialog({
  moving,
  title,
  onMove,
  onClose,
}: {
  moving: Moving | null
  title: string
  onMove: (to: Kind) => void
  onClose: () => void
}) {
  return (
    <Modal isOpen={moving !== null} onOpenChange={() => undefined}>
      {moving && (
        <Dialog>
          <DialogHeading>
            {moving.step === 'asking'
              ? `Move ‘${title}’ to ${kinds[moving.to].title}?`
              : moving.step === 'moving'
              ? `Moving to ${siteOf(moving.to).name}`
              : 'Couldn’t move it'}
          </DialogHeading>
          {moving.step === 'moving' ? (
            <ProgressBar
              isIndeterminate
              aria-label="Moving"
              className="mt-4 mb-2"
            />
          ) : (
            <>
              {moving.step === 'failed' ? (
                <Alert tone="danger" className="mt-4">
                  {moving.message}
                </Alert>
              ) : (
                <p className="mt-2 text-body">
                  Its categories, search description and featured image are only
                  for a post, so they won’t go with it.
                </p>
              )}
              <DialogActions>
                <Button variant="secondary" onPress={onClose}>
                  {moving.step === 'asking' ? 'Cancel' : 'Close'}
                </Button>
                {moving.step === 'asking' && (
                  <Button variant="primary" onPress={() => onMove(moving.to)}>
                    Move
                  </Button>
                )}
              </DialogActions>
            </>
          )}
        </Dialog>
      )}
    </Modal>
  )
}
