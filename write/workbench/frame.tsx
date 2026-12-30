import { device, isPhone, keyboardHeight, raiseKeyboard, stepId } from './setup'
import { EditorView } from '@codemirror/view'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-aria-components'
import { writeLocal } from '../src/local'
import { loadNotes } from '../src/store'
import { answers, steps } from './steps'
import './workbench.css'

const step = steps.find(({ id }) => id === stepId) ?? steps[0]
document.title = step.name

device.offline = !!step.offline
device.answers = { ...answers, ...step.answers }
step.copies?.forEach(writeLocal)
void loadNotes('iamsteve')

const typing = step.keyboard && isPhone
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider navigate={() => {}}>{step.render()}</RouterProvider>
    {typing && (
      <div
        className="fixed inset-x-0 bottom-0 bg-bleed/12"
        style={{ height: keyboardHeight }}
      />
    )}
  </StrictMode>
)

const named = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')].find(
    (element) =>
      (element.ariaLabel ?? element.textContent?.trim()) === name &&
      element.checkVisibility()
  )

async function press(names: string[]) {
  for (const name of names) {
    let button = named(name)
    for (let tries = 0; !button && tries < 60; tries++) {
      await new Promise((resolve) => setTimeout(resolve, 50))
      button = named(name)
    }
    button?.click()
  }
}

async function placeCursor(words: string) {
  let view: EditorView | null = null
  for (let tries = 0; !view && tries < 60; tries++) {
    await new Promise((resolve) => setTimeout(resolve, 50))
    const editor = document.querySelector<HTMLElement>('.cm-editor')
    view = editor && EditorView.findFromDOM(editor)
  }
  if (!view) return
  const anchor = view.state.doc.toString().indexOf(words) + words.length
  view.dispatch({ selection: { anchor } })
  view.focus()
}

if (typing) raiseKeyboard()
if (step.cursor) void placeCursor(step.cursor)
if (step.press) void press(step.press)
