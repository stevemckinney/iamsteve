export default function Illustration({
  width = 96,
  height = 96,
  viewBox = '0 0 96 96',
  className = '',
  symbolId,
  children,
  ...props
}) {
  if (symbolId) {
    return (
      <symbol id={symbolId} viewBox={viewBox} fill="none">
        {children}
      </symbol>
    )
  }

  return (
    <svg
      width={width}
      height={height}
      fill="none"
      viewBox={viewBox}
      className={className}
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}
