// A note’s address on the site, with the part its title makes in ink, so it’s
// clear what changes as the title does
export function Address({ slug }: { slug: string }) {
  return (
    <span className="font-(family-name:--typeface-mono) text-label text-muted [overflow-wrap:anywhere]">
      iamsteve.me/notes/<span className="text-ink">{slug}</span>
    </span>
  )
}
