'use client'
import {
  DialogTrigger,
  ModalOverlay,
  Modal as AriaModal,
  Dialog,
} from 'react-aria-components'

export function Modal({ children, content, ariaLabel = 'Dialog' }) {
  return (
    <DialogTrigger>
      {children}
      <ModalOverlay className="fixed inset-0 z-50 bg-canvas transition-opacity duration-300 motion-reduce:transition-none data-[entering]:opacity-0 data-[exiting]:opacity-0">
        <AriaModal className="fixed inset-0 outline-none transition-all duration-300 motion-reduce:transition-none data-[exiting]:delay-[50ms] data-[entering]:opacity-0 data-[entering]:scale-95 data-[entering]:-translate-y-2 data-[exiting]:opacity-0 data-[exiting]:scale-95 data-[exiting]:-translate-y-2">
          <Dialog aria-label={ariaLabel} className="outline-none w-full h-full">
            {({ close }) => content({ close })}
          </Dialog>
        </AriaModal>
      </ModalOverlay>
    </DialogTrigger>
  )
}
