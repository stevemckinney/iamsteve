'use client'

import { useEffect, useState } from 'react'

const ViewCounter = ({
  slug,
  initialViews,
  trackView,
  className = 'text-emphasis',
}) => {
  const [views, setViews] = useState(initialViews)
  const [isUpdated, setIsUpdated] = useState(false)

  useEffect(() => {
    if (!trackView || process.env.NEXT_PUBLIC_ENABLE_VIEW_COUNTING !== 'true') {
      return
    }

    const storageKey = `viewed-${slug}`

    try {
      const seen = sessionStorage.getItem(storageKey)
      if (seen) {
        const count = Number(seen)
        // The cached page can be an hour behind the count this tab was given
        if (count) setViews((current) => Math.max(current ?? 0, count))
        return
      }
    } catch (error) {
      console.error('Error reading view session:', error)
    }

    const controller = new AbortController()
    let highlightTimer = null

    fetch(`/api/views/${encodeURIComponent(slug)}`, {
      method: 'POST',
      keepalive: true,
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!data || controller.signal.aborted) return

        try {
          sessionStorage.setItem(
            storageKey,
            typeof data.views === 'number' ? data.views : 'true'
          )
        } catch (error) {
          console.error('Error storing view session:', error)
        }

        if (typeof data.views !== 'number') return

        setViews((current) =>
          typeof current === 'number' && data.views <= current
            ? current
            : data.views
        )
        setIsUpdated(true)
        highlightTimer = window.setTimeout(() => setIsUpdated(false), 2000)
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') {
          console.error('Error updating view count:', error)
        }
      })

    return () => {
      controller.abort()
      if (highlightTimer) window.clearTimeout(highlightTimer)
    }
  }, [slug, trackView])

  if (
    process.env.NEXT_PUBLIC_ENABLE_VIEW_COUNTING !== 'true' ||
    typeof views !== 'number'
  ) {
    return null
  }

  return (
    <span
      className={`${className} ${
        isUpdated
          ? 'text-counter-updated transition-colors duration-1000 ease-out'
          : ''
      }`}
    >
      {`${views.toLocaleString('en-GB')} views`}
    </span>
  )
}

export default ViewCounter
