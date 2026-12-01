/**
 * The heading scripts/process-notes.js takes a note’s title from and strips
 * from its body: the first line starting with “# ”, outside fenced code,
 * where a shell comment or a Markdown example starts the same way.
 *
 * The writing app (write/) won’t publish a note with one, as the action would
 * take it out on main, so both read the rule from here. The .mjs extension
 * lets the action’s CommonJS script import it.
 *
 * @param {string} body
 * @returns {{ title: string, start: number, end: number } | null} The title,
 *   and where the line starts and ends in the body, with its newline
 */
export function findHeading(body) {
  let fence = null
  let start = 0
  for (const line of body.split('\n')) {
    const end = Math.min(start + line.length + 1, body.length)
    const text = line.replace(/\r$/, '')
    const marker = text.match(/^ {0,3}(`{3,}|~{3,})/)
    if (fence) {
      // Closed by a run of the same mark, at least as long, and nothing else
      if (
        marker &&
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        !text.slice(marker[0].length).trim()
      ) {
        fence = null
      }
    } else if (marker) {
      fence = marker[1]
    } else {
      const heading = text.match(/^#\s+(.+)$/)
      if (heading) return { title: heading[1].trim(), start, end }
    }
    start = end
  }
  return null
}
