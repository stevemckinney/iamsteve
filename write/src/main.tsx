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

// Opens without a signal, once it’s been opened with one. Not in development,
// where it would hold on to files Vite is changing
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
