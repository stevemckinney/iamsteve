import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { EditorState } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import { spaceBlocks, spacing } from './spacing'

const language = markdown({ base: markdownLanguage })

// Each line as it sits: a gap, or its words with the room above it in rem,
// and whether it’s indented. A blank line that isn’t a gap shows as ·
function lay(text: string) {
  const state = EditorState.create({ doc: text, extensions: [language] })
  const { decorations, atoms } = spaceBlocks(state)
  const marks = new Map<number, string>()
  decorations.between(0, state.doc.length, (from, _to, deco) => {
    const { class: name, attributes } = deco.spec
    const space = attributes?.style.match(/--cm-space: ([\d.]+)rem/)?.[1]
    const indent = name === 'cm-indent' && 'indent'
    marks.set(
      from,
      name === 'cm-blank' ? 'gap' : [space, indent].filter(Boolean).join(', ')
    )
  })
  const lines: string[] = []
  for (let n = 1; n <= state.doc.lines; n++) {
    const line = state.doc.line(n)
    const mark = marks.get(line.from)
    lines.push(
      mark === 'gap'
        ? '(gap)'
        : `${line.text || '·'}${mark ? ` (${mark})` : ''}`
    )
  }
  const skips: number[][] = []
  atoms.between(0, state.doc.length, (from, to) => {
    skips.push([from, to])
  })
  return { lines, skips }
}

describe('spacing', () => {
  it('sets paragraphs apart as the site does, over blank lines that take no room', () => {
    expect(lay('One\n\nTwo\n\nThree')).toEqual({
      lines: [
        'One',
        '(gap)',
        'Two (0.5, indent)',
        '(gap)',
        'Three (0.5, indent)',
      ],
      skips: [
        [3, 5],
        [8, 10],
      ],
    })
  })

  it('gives headings, lists and quotes their room', () => {
    expect(
      lay('## One\n\nText\n\n- a\n- b\n\nMore\n\n### Two\n\n> Said\n\nEnd')
        .lines
    ).toEqual([
      '## One',
      '(gap)',
      'Text (0.5, indent)',
      '(gap)',
      '- a (0.5)',
      '- b',
      '(gap)',
      'More (0.75, indent)',
      '(gap)',
      '### Two (1.25)',
      '(gap)',
      '> Said (1)',
      '(gap)',
      'End (1, indent)',
    ])
  })

  it('leaves blank lines in code as they are', () => {
    expect(lay('One\n\n```\na\n\nb\n```\n\nTwo').lines).toEqual([
      'One',
      '(gap)',
      '``` (2)',
      'a',
      '·',
      'b',
      '```',
      '(gap)',
      'Two (2, indent)',
    ])
  })

  it('keeps a blank line between gaps as a paragraph to write in', () => {
    expect(lay('One\n\n\n\nTwo')).toEqual({
      lines: ['One', '(gap)', '· (0.5, indent)', '(gap)', 'Two (0.5, indent)'],
      skips: [
        [3, 5],
        [5, 7],
      ],
    })
    expect(lay('One\n\n').lines).toEqual(['One', '(gap)', '· (0.5, indent)'])
    // A line break, as Shift-Return leaves
    expect(lay('One\n').lines).toEqual(['One', '·'])
  })

  it('gives a figure its room, and keeps a code figure’s parts together', () => {
    expect(
      lay('One\n\n<Figure src="a">\n<Image src="a" />\n</Figure>\n\nTwo').lines
    ).toEqual([
      'One',
      '(gap)',
      '<Figure src="a"> (1)',
      '<Image src="a" />',
      '</Figure>',
      '(gap)',
      'Two (1, indent)',
    ])
    expect(
      lay(
        'One\n\n<CodeFigure title="x">\n\n```css\na\n```\n\n</CodeFigure>\n\nTwo'
      ).lines
    ).toEqual([
      'One',
      '(gap)',
      '<CodeFigure title="x"> (2)',
      '(gap)',
      '```css',
      'a',
      '```',
      '(gap)',
      '</CodeFigure>',
      '(gap)',
      'Two (2, indent)',
    ])
  })

  it('keeps the caret off a gap, however it gets there', () => {
    const state = EditorState.create({
      doc: 'One\n\nTwo',
      extensions: [language, spacing],
    })
    expect(
      state.update({ selection: { anchor: 4 } }).state.selection.main.head
    ).toBe(5)
  })
})
