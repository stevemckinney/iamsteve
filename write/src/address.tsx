import { kinds, siteOf, type Kind } from '../shared/kinds'

// An address on the site, with the part its title makes in ink, so it’s clear
// what changes as the title does
export function Address({ kind, slug }: { kind: Kind; slug: string }) {
  return (
    <span className="font-(family-name:--typeface-mono) text-label text-muted [overflow-wrap:anywhere]">
      {siteOf(kind).name}/{kinds[kind].address}/
      <span className="text-ink">{slug}</span>
    </span>
  )
}
