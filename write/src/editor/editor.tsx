import { EditorState } from '@codemirror/state'
import { EditorView, type ViewUpdate } from '@codemirror/view'
import { useEffect, useRef, type RefObject } from 'react'
import { kinds, type Kind } from '../../shared/kinds'
import { findLinks } from '../links'
import { createExtensions } from './extensions'

interface Props {
  kind: Kind
  initial: string
  viewRef: RefObject<EditorView | null>
  onChange: (text: string) => void
  onUpdate: (update: ViewUpdate) => void
  bottomMargin: () => number
  uploadImage: (file: File) => Promise<string>
  onImageProblem: (message: string) => void
}

// CodeMirror, made once and then left to run. The screen talks to it through
// the view, as it’s the one place the text lives while it’s being written
export function Editor({ kind, initial, viewRef, ...handlers }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(handlers)
  latest.current = handlers

  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initial,
        extensions: createExtensions({
          onChange: (text) => latest.current.onChange(text),
          onUpdate: (update) => latest.current.onUpdate(update),
          bottomMargin: () => latest.current.bottomMargin(),
          findLinks: () => findLinks(kinds[kind].site),
          images: {
            upload: (file) => latest.current.uploadImage(file),
            onProblem: (message) => latest.current.onImageProblem(message),
          },
        }),
      }),
    })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
    }
    // The text it starts with is read once, when it’s made
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={host} className="text-[1.0625rem] md:text-lg" />
}

// Puts new text in, as when a version from another device is taken
export function replaceText(view: EditorView, text: string) {
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: text },
  })
}
