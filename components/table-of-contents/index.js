import { createNestedHeadings } from './create-nested-headings'
import Collapsible from './collapsible'

export default function TableOfContents({
  headings,
  open = false,
  idPrefix = 'toc',
}) {
  const nestedHeadings = createNestedHeadings(headings)

  return (
    <Collapsible
      nestedHeadings={nestedHeadings}
      headings={headings}
      open={open}
      idPrefix={idPrefix}
    />
  )
}
