'use client'
import dynamic from 'next/dynamic'
import { Button } from 'react-aria-components'
import { Modal } from '@/components/modal'
import Icon from '@/components/icon'

// Loads the lightbox (and motion/react) only when a reader opens the modal,
// keeping the inline trigger lightweight on initial page load.
const LightboxContent = dynamic(
  () => import('@/components/figure-modal').then((mod) => mod.LightboxContent),
  { ssr: false }
)

export function FigureModal({ children, src, alt }) {
  return (
    <Modal
      ariaLabel={alt ? `Enlarged image: ${alt}` : 'Enlarged image'}
      content={({ close }) => (
        <LightboxContent src={src} alt={alt} close={close} />
      )}
    >
      <Button
        className="group cursor-zoom-in text-left my-4 block w-full"
        aria-label={alt ? `Enlarge image: ${alt}` : 'Enlarge image'}
      >
        <span className="relative block">
          {children}
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity ease-out duration-200 bg-[light-dark(theme(--color-neutral-01-50/.8),theme(--color-fern-1100/.8))] backdrop-blur-md shadow-reduced p-2 rounded-sm"
          >
            <Icon icon="enlarge" size={16} />
          </span>
        </span>
      </Button>
    </Modal>
  )
}
