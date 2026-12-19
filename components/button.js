import NextLink from 'next/link'
import { cn } from '@/lib/utils'

const styleVariants = {
  dandelion: 'button-dandelion',
}

const Button = ({
  theme,
  className,
  href,
  type = 'button',
  children,
  ...rest
}) => {
  const classes = cn(
    'select-none font-ui text-base/tight lowercase text-center',
    theme && styleVariants[theme],
    className
  )

  if (href) {
    const isInternalLink = href.startsWith('/')
    const isAnchorLink = href.startsWith('#')

    if (isInternalLink) {
      return (
        <NextLink href={href} {...rest} className={classes}>
          {children}
        </NextLink>
      )
    }

    if (isAnchorLink) {
      return (
        <a href={href} {...rest} className={classes}>
          {children}
        </a>
      )
    }

    return (
      <a rel="noopener noreferrer" href={href} {...rest} className={classes}>
        {children}
      </a>
    )
  }

  return (
    <button type={type} {...rest} className={classes}>
      <span>{children}</span>
    </button>
  )
}

export default Button
