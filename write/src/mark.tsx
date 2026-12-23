import { Button } from '@parchment/loupe/ui'
import type { ReactNode } from 'react'
import { glass } from './glass'

// Every surface is 44px high, with its buttons 40px circles 2px in, as the
// note’s header is
export const surface = `flex-nowrap! gap-0.5 rounded-full p-0.5 ${glass}`

// A 40px circle, as the note header’s buttons are
export const mark = 'size-10 shrink-0 rounded-full px-0'

export function Mark({
  label,
  pressed,
  expanded,
  disabled,
  onPress,
  children,
}: {
  label: string
  pressed?: boolean
  expanded?: boolean
  // Still takes the tap, as one on a disabled button can close the keyboard
  disabled?: boolean
  onPress: () => void
  children: ReactNode
}) {
  return (
    <Button
      variant="ghost"
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-disabled={disabled}
      preventFocusOnPress
      onPress={disabled ? undefined : onPress}
      className={`${mark} aria-disabled:text-muted/64 aria-expanded:bg-bleed/12 aria-pressed:bg-bleed/12`}
    >
      {children}
    </Button>
  )
}
