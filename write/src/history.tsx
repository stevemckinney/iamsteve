import { redo, redoDepth, undo, undoDepth } from '@codemirror/commands'
import type { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { ArrowUturnLeft, ArrowUturnRight } from '@parchment/loupe/icons'
import { Toolbar } from '@parchment/loupe/ui'
import { Mark, surface } from './mark'

export interface Steps {
  undo: boolean
  redo: boolean
}

// Whether there’s anything to undo, or to put back
export const stepsOf = (state: EditorState): Steps => ({
  undo: undoDepth(state) > 0,
  redo: redoDepth(state) > 0,
})

// ⌘Z and ⇧⌘Z, which a phone’s keyboard doesn’t have. They leave the focus
// where it is, so the keyboard stays up, or down
export function History({
  view,
  steps,
}: {
  view: EditorView | null
  steps: Steps
}) {
  return (
    <Toolbar aria-label="History" className={surface}>
      <Mark
        label="Undo"
        disabled={!steps.undo}
        onPress={() => view && undo(view)}
      >
        <ArrowUturnLeft />
      </Mark>
      <Mark
        label="Redo"
        disabled={!steps.redo}
        onPress={() => view && redo(view)}
      >
        <ArrowUturnRight />
      </Mark>
    </Toolbar>
  )
}
