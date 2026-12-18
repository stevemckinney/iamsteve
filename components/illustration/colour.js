export default function Colour({
  width = 32,
  height = 32,
  className = '',
  ...props
}) {
  return (
    <svg
      width={width}
      height={height}
      fill="none"
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        className="illo-fill-foreground illo-stroke-border"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeMiterlimit="10"
        strokeWidth="2"
        d="M28 9H12c-1.7 0-3 1.3-3 3v16c0 1.7 1.3 3 3 3h16c1.7 0 3-1.3 3-3V12c0-1.7-1.3-3-3-3Zm-1 18H13V13h14v14Z"
      />
      <path
        className="illo-fill-surface-100"
        d="M20 23H4c-1.7 0-3-1.3-3-3V4c0-1.7 1.3-3 3-3h16c1.7 0 3 1.3 3 3v16c0 1.7-1.3 3-3 3Z"
      />
      <path
        className="illo-fill-foreground"
        d="M20 1H4C2.3 1 1 2.3 1 4v3c0-1.7 1.3-3 3-3h16c1.7 0 3 1.3 3 3V4c0-1.7-1.3-3-3-3Z"
      />
      <path
        className="illo-fill-lowlight"
        d="M20 20H4c-1.7 0-3-1.3-3-3v3c0 1.7 1.3 3 3 3h16c1.7 0 3-1.3 3-3v-3c0 1.7-1.3 3-3 3Z"
      />
      <path
        className="illo-stroke-border"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeMiterlimit="10"
        strokeWidth="2"
        d="M20 23H4c-1.7 0-3-1.3-3-3V4c0-1.7 1.3-3 3-3h16c1.7 0 3 1.3 3 3v16c0 1.7-1.3 3-3 3Z"
      />
    </svg>
  )
}
