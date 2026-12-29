import { siteFolder, type Kind } from '../shared/kinds'

// A note’s or post’s address on the site, with the part its title makes in ink, so it’s
// clear what changes as the title does
export function Address({ kind, slug }: { kind: Kind; slug: string }) {
  return (
    <span className="font-(family-name:--typeface-mono) text-label text-muted [overflow-wrap:anywhere]">
      iamsteve.me/{siteFolder[kind]}/<span className="text-ink">{slug}</span>
    </span>
  )
}
