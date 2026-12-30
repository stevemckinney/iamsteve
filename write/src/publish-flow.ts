import { useEffect, useRef, useState } from 'react'
import { kindOf, kinds } from '../shared/kinds'
import type { Note } from '../shared/types'
import { api, ApiError, type Published } from './api'

export type Phase =
  | { name: 'ready' }
  | { name: 'merging' }
  | { name: 'deploying' | 'live' | 'slow'; result: Published }
  | { name: 'failed'; result: Published; logs?: string }
  | { name: 'error'; error: ApiError }
  | { name: 'offline' }

interface Options {
  // The note’s new home, as soon as the pull request has merged
  onDone: (result: Published) => void
  // The note changed on another device, for the note to ask which to keep
  onConflict: (current: Note | null) => void
}

// Sends a note to main through a pull request, then watches for it
// to go live. It stops watching once whatever started it has gone
export function usePublish({ onDone, onConflict }: Options) {
  const [phase, setPhase] = useState<Phase>({ name: 'ready' })
  const watching = useRef(true)
  useEffect(() => {
    watching.current = true
    return () => {
      watching.current = false
    }
  }, [])

  async function start(run: () => Promise<Published>) {
    setPhase({ name: 'merging' })
    let result: Published
    try {
      result = await run()
    } catch (error) {
      if (!(error instanceof ApiError)) {
        return setPhase({
          name: 'error',
          error: new ApiError(500, String(error)),
        })
      }
      if (error.status === 409 && error.current !== undefined) {
        setPhase({ name: 'ready' })
        return onConflict(error.current)
      }
      return setPhase(
        error.status === 0 ? { name: 'offline' } : { name: 'error', error }
      )
    }
    onDone(result)
    setPhase({ name: 'deploying', result })
    // The site’s built from main once the merge lands
    for (let tries = 0; tries < 120 && watching.current; tries++) {
      await new Promise((resolve) => setTimeout(resolve, 3000))
      const deploy = await api
        .deploy(result.commit, kinds[kindOf(result.note.path)].site)
        .catch(() => null)
      if (deploy?.state === 'live') return setPhase({ name: 'live', result })
      if (deploy?.state === 'failed')
        return setPhase({ name: 'failed', result, logs: deploy.url })
    }
    if (watching.current) setPhase({ name: 'slow', result })
  }

  return { phase, start, reset: () => setPhase({ name: 'ready' }) }
}
