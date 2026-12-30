import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app'
import { settle } from './moved'
import { syncDrafts } from './offline'
import { loadNotes, refreshPosts } from './store'
import './app.css'

// The list loads, then anything written without a signal goes to GitHub
void loadNotes().then(syncDrafts).then(settle)

// Back from another app, or another device, the list catches up
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return
  void loadNotes().then(syncDrafts)
  refreshPosts()
})

addEventListener('online', () => {
  void syncDrafts().then(loadNotes)
  refreshPosts()
})

// Asks the browser to keep what’s on this device, so a copy written offline
// isn’t cleared to make room
void navigator.storage?.persist?.()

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
