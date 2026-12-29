import { describe, expect, it } from 'vitest'
import { checkBody } from '../check'
import { defaults, findComponent, specs, writeComponent } from './components'

const spec = (name: string) => specs.find((spec) => spec.name === name)!

describe('components', () => {
  it('reads the icon in notes-frequency.md', () => {
    const text =
      'I started this with [<Icon size={24} icon="collections" variant="none" /> Collections](/collections) for'
    const found = findComponent(text, text.indexOf('icon='))!
    expect(found.spec.name).toBe('Icon')
    expect(found.values.props).toEqual({
      icon: 'collections',
      size: 24,
      variant: 'none',
    })
    expect(text.slice(found.from, found.to)).toBe(
      '<Icon size={24} icon="collections" variant="none" />'
    )
  })

  it('writes an icon with only what isn’t a default', () => {
    expect(
      writeComponent(spec('Icon'), {
        props: { icon: 'pen', size: 16, variant: 'default' },
      })
    ).toBe('<Icon icon="pen" size={16} />')
  })

  it('round-trips a chat', () => {
    const values = {
      props: { title: 'Support' },
      items: [
        { props: { align: 'right' }, text: 'Is it “live” yet?' },
        { props: { align: 'left' }, text: 'Two minutes' },
      ],
    }
    const text = `Before\n\n${writeComponent(spec('Chat'), values)}\n\nAfter`
    expect(text).toContain(
      '<Chat title="Support">\n  <ChatMessage align="right">Is it “live” yet?</ChatMessage>\n  <ChatMessage>Two minutes</ChatMessage>\n</Chat>'
    )
    const found = findComponent(text, text.indexOf('Two'))!
    expect(found.values.items).toEqual(values.items)
    expect(found.values.props.title).toBe('Support')
  })

  it('round-trips a code figure', () => {
    const values = {
      props: { title: 'Grid', language: 'css' },
      code: '.grid {\n  display: grid;\n}',
    }
    const text = writeComponent(spec('CodeFigure'), values)
    expect(text).toBe(
      '<CodeFigure title="Grid" language="css">\n\n```css\n.grid {\n  display: grid;\n}\n```\n\n</CodeFigure>'
    )
    expect(findComponent(text, 5)!.values).toEqual(values)
  })

  it('finds nothing outside a component', () => {
    const text = 'One <Icon icon="pen" /> two'
    expect(findComponent(text, 1)).toBeNull()
    expect(findComponent(text, text.length)).toBeNull()
  })

  it('starts a chat with one message to fill in', () => {
    expect(defaults(spec('Chat')).items).toEqual([
      { props: { align: 'left' }, text: '' },
    ])
  })

  it('round-trips a tweet, which the site can build', async () => {
    const values = {
      props: {
        url: 'https://x.com/Interior/status/507185938620219395',
        author: 'US Department of the Interior',
        handle: 'Interior',
        date: '2014-09-03',
      },
      text: 'Sunsets over [@GrandTetonNPS](https://x.com/GrandTetonNPS).\nOne \\{brace\\}',
    }
    const written = writeComponent(spec('Tweet'), values)
    expect(written).toBe(
      '<Tweet url="https://x.com/Interior/status/507185938620219395" author="US Department of the Interior" handle="Interior" date="2014-09-03">\n\nSunsets over [@GrandTetonNPS](https://x.com/GrandTetonNPS).\nOne \\{brace\\}\n\n</Tweet>'
    )
    const text = `Before\n\n${written}\n\nAfter`
    const found = findComponent(text, text.indexOf('Sunsets'))!
    expect(found.values.props).toEqual(values.props)
    expect(found.values.text).toBe(values.text)
    await expect(checkBody(text, 'note')).resolves.toBeUndefined()
  })
})
