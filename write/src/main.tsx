import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app'
import { loadNotes } from './store'
import './app.css'

loadNotes()
// Back from another app, or another device, the list catches up
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') loadNotes()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
