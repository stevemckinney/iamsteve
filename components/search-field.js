'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Button } from 'react-aria-components'
import { cn } from '@/lib/utils'
import Icon from '@/components/icon'
import { fetchIndex } from '@/lib/search-cache'
import { fieldStyle } from '@/components/search-field-style'

export { fieldStyle }

const SearchModal = dynamic(() => import('./search-modal'), { ssr: false })
// A warm-up only, of the index and the menu's code side by side. If either
// fails the menu's own load and fetch retry, so nothing hears about it here.
const warm = () => {
  fetchIndex().catch(() => {})
  import('./search-modal').catch(() => {})
}

// A button dressed as a search field. The header owns the cmd K shortcut, so
// this only opens on press, standing in the scope it was given.
export default function SearchField({ scope, className, children }) {
  const [isOpen, setIsOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)

  // This field is the page's own search, so the index comes in once the page
  // has settled rather than on the first tap. Safari has no idle callback.
  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = requestIdleCallback(warm, { timeout: 3000 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(warm, 1500)
    return () => clearTimeout(id)
  }, [])

  return (
    <>
      <Button
        onPressStart={warm}
        onHoverStart={warm}
        onFocus={warm}
        onPress={() => {
          warm()
          setHasOpened(true)
          setIsOpen(true)
        }}
        className={cn(fieldStyle, 'cursor-default', className)}
      >
        <Icon icon="search" size={24} variant="header" aria-hidden="true" />
        {children}
      </Button>
      {hasOpened && (
        <SearchModal isOpen={isOpen} onOpenChange={setIsOpen} scope={scope} />
      )}
    </>
  )
}
