import {
  Facet,
  StateEffect,
  StateField,
  type EditorState,
  type Extension,
  type Range,
} from '@codemirror/state'
import {
  Decoration,
  EditorView,
  WidgetType,
  type DecorationSet,
} from '@codemirror/view'

export interface Images {
  // Sends the image to GitHub, and answers with its address on the site
  upload: (file: File) => Promise<string>
  onProblem: (message: string) => void
}

const images = Facet.define<Images, Images | null>({
  combine: (values) => values[0] ?? null,
})

// An image on a line of its own, at its address on the site
const line =
  /^!\[([^\]]*)\]\((\/images\/(?:notes|blog|guides)\/[\w@.-]+\.\w+)\)\s*$/

// Where the app shows an image from, by its address on the site. A note’s are
// at /api/images, and the rest are in a folder there, such as blog
export function imageSource(src: string) {
  return src.replace(/^\/images\/(notes\/)?/, '/api/images/')
}

class Preview extends WidgetType {
  constructor(readonly src: string, readonly alt: string) {
    super()
  }
  eq(other: Preview) {
    return other.src === this.src && other.alt === this.alt
  }
  toDOM() {
    const img = document.createElement('img')
    img.src = imageSource(this.src)
    img.alt = this.alt
    img.className = 'cm-image'
    return img
  }
}

function previews(state: EditorState): DecorationSet {
  const ranges: Range<Decoration>[] = []
  for (let n = 1; n <= state.doc.lines; n++) {
    const { text, to } = state.doc.line(n)
    const match = text.startsWith('![') && text.match(line)
    if (match) {
      ranges.push(
        Decoration.widget({
          widget: new Preview(match[2], match[1]),
          block: true,
          side: 1,
        }).range(to)
      )
    }
  }
  return Decoration.set(ranges)
}

const shown = StateField.define<DecorationSet>({
  create: previews,
  update: (value, tr) => (tr.docChanged ? previews(tr.state) : value),
  provide: (field) => EditorView.decorations.from(field),
})

// Where an image will go once it’s up, which moves with the text around it
class Pending extends WidgetType {
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-image-pending'
    span.textContent = 'Adding image…'
    return span
  }
}

const start = StateEffect.define<{ id: object; at: number }>()
const end = StateEffect.define<object>()

const pending = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    value = value.map(tr.changes)
    for (const effect of tr.effects) {
      if (effect.is(start)) {
        value = value.update({
          add: [
            Decoration.widget({
              widget: new Pending(),
              side: 1,
              id: effect.value.id,
            }).range(effect.value.at),
          ],
        })
      } else if (effect.is(end)) {
        value = value.update({
          filter: (_from, _to, decoration) =>
            decoration.spec.id !== effect.value,
        })
      }
    }
    return value
  },
  provide: (field) => EditorView.decorations.from(field),
})

function placeOf(state: EditorState, id: object) {
  let at: number | null = null
  state.field(pending).between(0, state.doc.length, (from, _to, decoration) => {
    if (decoration.spec.id === id) at = from
  })
  return at
}

export const accepted = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
]

// Each image goes on a paragraph of its own where the cursor was, or where it
// was dropped, with the cursor in its alt text if it hasn’t moved on since
export function addImages(view: EditorView, files: File[], at?: number) {
  const config = view.state.facet(images)
  if (!config) return
  const from = at ?? view.state.selection.main.head
  for (const file of files) {
    if (!accepted.includes(file.type)) {
      config.onProblem(`${file.name} isn’t a PNG, JPEG, GIF, WebP or AVIF`)
      continue
    }
    const id = {}
    view.dispatch({ effects: start.of({ id, at: from }) })
    config.upload(file).then(
      (src) => {
        const pos = placeOf(view.state, id)
        if (pos === null) return
        const { state } = view
        const lineAt = state.doc.lineAt(pos)
        const place = lineAt.text.trim() ? lineAt.to : lineAt.from
        const before = state.sliceDoc(0, place)
        const after = state.sliceDoc(place)
        const lead =
          !before || before.endsWith('\n\n')
            ? ''
            : before.endsWith('\n')
            ? '\n'
            : '\n\n'
        const trail = after.startsWith('\n\n')
          ? ''
          : after.startsWith('\n')
          ? '\n'
          : '\n\n'
        const insert = `${lead}![](${src})${trail}`
        const cursor = state.selection.main
        view.dispatch({
          changes: { from: place, insert },
          effects: end.of(id),
          selection:
            cursor.empty && cursor.head === pos
              ? { anchor: place + lead.length + 2 }
              : undefined,
        })
      },
      (error) => {
        view.dispatch({ effects: end.of(id) })
        config.onProblem(error instanceof Error ? error.message : String(error))
      }
    )
  }
}

const imageFiles = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'))

// A screenshot pasted, or an image dropped on the note, goes up to GitHub
const events = EditorView.domEventHandlers({
  paste(event, view) {
    const files = imageFiles(event.clipboardData)
    if (!files.length) return false
    event.preventDefault()
    addImages(view, files)
    return true
  },
  drop(event, view) {
    const files = imageFiles(event.dataTransfer)
    if (!files.length) return false
    event.preventDefault()
    const at = view.posAtCoords({ x: event.clientX, y: event.clientY })
    addImages(view, files, at ?? undefined)
    return true
  },
})

export function imageUploads(config: Images): Extension {
  return [images.of(config), shown, pending, events]
}
