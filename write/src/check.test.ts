import { describe, expect, it } from 'vitest'
import { checkBody } from './check'

describe('checkBody', () => {
  it('passes a note the site can build', async () => {
    await expect(
      checkBody(
        'A note with <Icon icon="pen" size={16} variant="none" /> inline.\n\n| a | b |\n| - | - |\n| 1 | 2 |',
        'note'
      )
    ).resolves.toBeUndefined()
  })

  it('stops a curly quote round a prop, at its line', async () => {
    const error = await checkBody('Hello\n\n<Icon icon=“pen” />', 'note').catch(
      (error) => error
    )
    expect(error.status).toBe(422)
    expect(error.message).toMatch(/^Line 3 would stop the site building: /)
  })

  it('stops a single # heading, which the site’s action takes out', async () => {
    const error = await checkBody('Text\n\n# A heading', 'note').catch((e) => e)
    expect(error.status).toBe(422)
    expect(error.message).toMatch(/^Line 3 starts with “# ”/)
  })

  it('leaves one in a post, as some have them', async () => {
    await expect(
      checkBody('Text\n\n# A heading', 'post')
    ).resolves.toBeUndefined()
  })

  it('finds a tag left open at the end', async () => {
    const error = await checkBody(
      'Text\n\n<Chat title="On the train">\n  <ChatMessage>Hi</ChatMessage>',
      'note'
    ).catch((error) => error)
    expect(error.message).toMatch(/^Line 3 /)
  })

  it('stops a component in a guide, but not one written about', async () => {
    const guide = (body: string) => checkBody(body, 'guide')
    await expect(
      guide(
        '# A heading\n\n`<Chat>` and <https://a.com>\n\n```tsx\n<Icon />\n```'
      )
    ).resolves.toBeUndefined()
    const error = await guide('```\n<A />\n```\n\n<Chat>Hi</Chat>').catch(
      (error) => error
    )
    expect(error.message).toMatch(/^Line 5 has a component/)
  })
})
