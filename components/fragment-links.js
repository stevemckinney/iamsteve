'use client'

import { useEffect, useState } from 'react'

export default function FragmentLinks() {
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    let timer = null

    function copyHeadingLink(target) {
      const heading = target.closest('h2, h3, h4, h5, h6')
      if (!heading?.id) return

      history.replaceState(null, '', `#${heading.id}`)
      navigator.clipboard?.writeText(window.location.href).catch(() => {})
      setAnnouncement('Section link copied')
      clearTimeout(timer)
      timer = setTimeout(() => setAnnouncement(''), 2000)
    }

    function handleClick(e) {
      copyHeadingLink(e.target)
    }

    function handleKeyDown(e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        copyHeadingLink(e.target)
      }
    }

    const fragments = document.querySelectorAll('.fragment')
    fragments.forEach((el) => {
      el.style.cursor = 'pointer'
      el.addEventListener('click', handleClick)

      // Not around a link, where Enter has to follow the link
      if (el.querySelector('a')) return
      el.setAttribute('role', 'button')
      el.tabIndex = 0
      el.addEventListener('keydown', handleKeyDown)
    })

    return () => {
      clearTimeout(timer)
      fragments.forEach((el) => {
        el.removeEventListener('click', handleClick)
        el.removeEventListener('keydown', handleKeyDown)
      })
    }
  }, [])

  return (
    <span className="sr-only" aria-live="polite" role="status">
      {announcement}
    </span>
  )
}
