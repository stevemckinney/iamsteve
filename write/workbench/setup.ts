import type { Answers } from './steps'

// Stands in for the device and the Worker in a step’s frame. Imported before
// anything from the app, as some of it looks at these as it loads
const params = new URLSearchParams(location.search)

export const stepId = params.get('id')
export const isPhone = params.get('view') === 'phone'

document.documentElement.style.colorScheme = params.get('theme') ?? ''

// Loupe’s larger text on a touch screen, which its CSS asks the real one for
if (isPhone)
  document.documentElement.style.setProperty('--text-control', '1rem')

const match = window.matchMedia.bind(window)
window.matchMedia = (query) =>
  query === '(hover: none) and (pointer: coarse)'
    ? match(isPhone ? 'all' : 'not all')
    : match(query)

// A step’s copies stay in its frame, away from the app’s own at this address,
// and reloading puts the step back as it was
const kept = new Map<string, string>()
const storage: Storage = {
  get length() {
    return kept.size
  },
  key: (index) => [...kept.keys()][index] ?? null,
  getItem: (key) => kept.get(key) ?? null,
  setItem: (key, value) => void kept.set(key, value),
  removeItem: (key) => void kept.delete(key),
  clear: () => kept.clear(),
}
Object.defineProperty(window, 'localStorage', { value: storage })

// A step stays where it is, whatever’s pressed in it
history.pushState = () => {}
history.replaceState = () => {}

export const device = { offline: false, answers: {} as Answers }

Object.defineProperty(navigator, 'onLine', { get: () => !device.offline })

const request = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const path = String(input)
  if (!path.startsWith('/api/')) return request(input, init)
  if (device.offline) throw new TypeError('Offline')
  const answer = device.answers[`${init?.method ?? 'GET'} ${path.slice(4)}`]
  if (answer === undefined) return new Promise(() => {})
  const data =
    typeof answer === 'function'
      ? answer(init?.body ? JSON.parse(String(init.body)) : undefined)
      : answer
  return data instanceof Response
    ? data.clone()
    : new Response(JSON.stringify(data))
}

// The height iOS’s keyboard takes, as far as the app can tell
export const keyboardHeight = 336

export function raiseKeyboard() {
  const viewport = window.visualViewport!
  Object.defineProperty(viewport, 'height', {
    get: () => innerHeight - keyboardHeight,
  })
  viewport.dispatchEvent(new Event('resize'))
}
