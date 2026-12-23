import { cn } from '@/lib/utils'
// Imported for an address that changes with the drawings, as browsers keep it
import sprite from '../../public/icons.svg'

const folderIcons = new Set(['everything', 'archive', 'all', 'folder'])
const penIcons = new Set(['design', 'pen'])

const variantClasses = {
  default: 'icon',
  header: 'icon-header',
  'on-light': 'icon-on-light',
  none: '',
}

const Icon = ({
  icon = 'folder',
  className,
  variant = 'default',
  size = 24,
  ...props
}) => {
  const normalisedIcon = icon.toLowerCase()

  const resolvedIcon = folderIcons.has(normalisedIcon)
    ? 'folder'
    : penIcons.has(normalisedIcon)
    ? 'pen'
    : normalisedIcon

  const variantClass =
    variant in variantClasses ? variantClasses[variant] : 'icon'

  const isDecorative =
    !('aria-label' in props) &&
    !('aria-labelledby' in props) &&
    !('aria-hidden' in props)

  return (
    <svg
      width={size}
      height={size}
      focusable="false"
      aria-hidden={isDecorative ? 'true' : undefined}
      className={cn('shrink-0', 'text-current', variantClass, className)}
      {...props}
    >
      <use href={`${sprite.src}#${resolvedIcon}`} width="100%" height="100%" />
    </svg>
  )
}

export default Icon
