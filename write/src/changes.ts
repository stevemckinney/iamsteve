import { diffArrays, diffWords } from 'diff'

export interface Part {
  text: string
  change?: 'added' | 'removed'
}

// A note’s changes paragraph by paragraph, as the publish screen shows them:
// what changed, a paragraph either side of it, and the rest folded away
export type Block =
  | { kind: 'same' | 'added' | 'removed'; text: string }
  | { kind: 'edited'; parts: Part[] }
  | { kind: 'folded'; count: number }

const paragraphs = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

// How much of the shorter paragraph the other keeps, from 0 to 1
function likeness(before: string, after: string) {
  const kept = diffWords(before, after)
    .filter((part) => !part.added && !part.removed)
    .reduce((sum, part) => sum + part.value.trim().length, 0)
  return kept / Math.max(1, Math.min(before.length, after.length))
}

function edit(before: string, after: string): Block {
  return {
    kind: 'edited',
    parts: diffWords(before, after).map((part) =>
      part.added
        ? { text: part.value, change: 'added' }
        : part.removed
        ? { text: part.value, change: 'removed' }
        : { text: part.value }
    ),
  }
}

// Paragraphs taken out where others went in. Each pairs with the first of
// those that keeps at least half of it, as an edit, and the rest read as
// out and in, so a rewrite isn’t shown as a tangle of marks
function match(out: string[], into: string[]): Block[] {
  const blocks: Block[] = []
  let next = 0
  for (const before of out) {
    const found = into.findIndex(
      (after, i) => i >= next && likeness(before, after) >= 0.5
    )
    if (found < 0) {
      blocks.push({ kind: 'removed', text: before })
      continue
    }
    for (const text of into.slice(next, found))
      blocks.push({ kind: 'added', text })
    blocks.push(edit(before, into[found]))
    next = found + 1
  }
  for (const text of into.slice(next)) blocks.push({ kind: 'added', text })
  return blocks
}

export function compare(before: string, after: string): Block[] {
  const runs = diffArrays(paragraphs(before), paragraphs(after))
  const blocks: Block[] = []
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i]
    if (!run.added && !run.removed) {
      for (const text of run.value) blocks.push({ kind: 'same', text })
      continue
    }
    const next = runs[i + 1]
    const pair = next && run.removed && next.added ? next : null
    blocks.push(
      ...match(
        run.removed ? run.value : [],
        pair ? pair.value : run.added ? run.value : []
      )
    )
    if (pair) i++
  }
  return fold(blocks)
}

function fold(blocks: Block[]): Block[] {
  const changed = (block?: Block) => !!block && block.kind !== 'same'
  if (!blocks.some(changed)) return []
  const kept: Block[] = []
  let folded = 0
  blocks.forEach((block, i) => {
    if (
      block.kind !== 'same' ||
      changed(blocks[i - 1]) ||
      changed(blocks[i + 1])
    ) {
      if (folded) kept.push({ kind: 'folded', count: folded })
      folded = 0
      kept.push(block)
    } else {
      folded++
    }
  })
  if (folded) kept.push({ kind: 'folded', count: folded })
  return kept
}

export function summarise(blocks: Block[]) {
  const count = (kind: Block['kind']) =>
    blocks.filter((block) => block.kind === kind).length
  return {
    edited: count('edited'),
    added: count('added'),
    removed: count('removed'),
  }
}
