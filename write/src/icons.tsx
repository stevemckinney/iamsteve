import type { SiteId } from '../shared/kinds'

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

// Each site’s own mark, from its app/icon.svg and Loupe’s logos
export function SiteMark({ site }: { site: SiteId }) {
  if (site === 'parchment')
    return (
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-5 fill-current"
        fillRule="evenodd"
      >
        <path
          opacity=".24"
          d="M19 9v2h-8v9H9v2h1.343a4 4 0 0 0 2.829-1.172l6.656-6.656A4 4 0 0 0 21 11.343V9z"
        />
        <path d="M7.8 2h8.4c1.68 0 2.52 0 3.162.327a3 3 0 0 1 1.311 1.311C21 4.28 21 5.12 21 6.8v1.4c0 1.68 0 2.52-.327 3.162a3 3 0 0 1-1.897 1.536C18.395 13 17.93 13 17 13s-1.394 0-1.78.077a4 4 0 0 0-3.143 3.143C12 16.606 12 17.07 12 18s0 1.395-.102 1.776a3 3 0 0 1-1.75 1.996C9.597 22 8.898 22 7.5 22s-2.097 0-2.648-.228a3 3 0 0 1-1.525-1.41C3 19.72 3 18.88 3 17.2V6.8c0-1.68 0-2.52.327-3.162a3 3 0 0 1 1.311-1.311C5.28 2 6.12 2 7.8 2" />
      </svg>
    )
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-5 fill-current">
      <path d="M0.481 10.733C-0.692 7.504 0.329 3.886 3.016 1.745C5.703-0.395 9.457-0.581 12.343 1.283C15.228 3.148 16.601 6.647 15.753 9.977C14.905 13.306 12.026 15.723 8.6 15.98C8.6 13.6 9.067 11.733 9.667 10.4C12.2 10.267 14 8.333 14 5.633L11.067 5.2L9.6 3L8.6 3.467L7.533 2.733C6.667 3.267 5.2 3.8 3.267 3.8C3.267 6.667 2 9.267 1.733 9.467L2.867 9.467C5.289 9.489 6.867 8.2 7.6 5.6C7.6 9.067 5.467 10.733 2.867 10.733Z" />
    </svg>
  )
}
