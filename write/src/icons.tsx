// Loupe has no numbered list yet, so this one’s drawn to sit beside its
// ListBullet, with the same lines on the same 16px grid
export function ListNumber() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4 fill-none stroke-current"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1.75 3.25 3 2.5v4M1.75 10.1c.2-.65.7-1 1.3-1 .75 0 1.25.45 1.25 1.1 0 1.1-2.4 1.9-2.55 3.3h2.6" />
      <path
        className="fill-current stroke-none"
        d="M6.5 3.25h7a.5.5 0 0 1 .5.5v.5a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-.5a.5.5 0 0 1 .5-.5m0 4h7a.5.5 0 0 1 .5.5v.5a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-.5a.5.5 0 0 1 .5-.5m0 4h7a.5.5 0 0 1 .5.5v.5a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-.5a.5.5 0 0 1 .5-.5"
      />
    </svg>
  )
}
