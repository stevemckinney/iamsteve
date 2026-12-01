import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import type { Proofread, Suggestion } from '../shared/types'
import { HttpError } from './http'

export type Proofreader = (input: Proofread) => Promise<Suggestion[]>

const suggestions = z.object({
  suggestions: z.array(
    z.object({
      field: z.enum(['title', 'summary', 'body']),
      kind: z.enum(['spelling', 'grammar', 'punctuation', 'style']),
      original: z.string(),
      replacement: z.string(),
      reason: z.string(),
    })
  ),
})

const system = `You proofread notes for iamsteve.me, a blog about design and front-end code, before they’re published. You get the title, summary and Markdown body.

Find mistakes and return each as a suggestion. Flag:
- spelling, in British English (colour, organise, behaviour)
- grammar: agreement, tense, missing or doubled words
- punctuation, to the site’s rules: curly quotes and apostrophes (’ “ ” ‘), an en dash (–) for ranges, titles and headings without a full stop
- style, only where it’s clearly wrong: a heading or title not in sentence case, a repeated word, a clumsy sentence that reads as a slip

Leave alone:
- anything in code, inline or fenced, and URLs, file names and Markdown syntax
- the writer’s voice, word choice and sentence length, when nothing’s wrong
- names of products and people, which keep their own spelling and case

Each original is the shortest stretch of text copied exactly from the field that still occurs once in it, usually a few words around the mistake, so the app can find and replace it. The replacement is that stretch corrected. Reasons are a short phrase, such as “British spelling” or “Curly apostrophe”. When there’s nothing to fix, return no suggestions.`

// Reads a note through Claude and returns what it would change, for the
// writer to take or leave before publishing
export function createProofreader(apiKey: string): Proofreader {
  const client = new Anthropic({ apiKey })
  return async ({ title, summary, body }) => {
    const response = await client.beta.messages
      .parse({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: {
          effort: 'medium',
          format: betaZodOutputFormat(suggestions),
        },
        // Should Opus decline, the same request runs on the model it suggests
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        messages: [
          {
            role: 'user',
            content: `<title>${title}</title>\n<summary>${
              summary ?? ''
            }</summary>\n<body>\n${body}\n</body>`,
          },
        ],
      })
      .catch((error) => {
        if (error instanceof Anthropic.AuthenticationError) {
          throw new HttpError(502, 'Anthropic refused the ANTHROPIC_API_KEY')
        }
        if (error instanceof Anthropic.RateLimitError) {
          throw new HttpError(429, 'Claude’s busy. Try again in a minute')
        }
        if (error instanceof Anthropic.APIError) {
          throw new HttpError(502, `Anthropic answered ${error.status}`)
        }
        throw error
      })
    if (response.stop_reason === 'refusal') {
      throw new HttpError(502, 'Claude wouldn’t proofread this one')
    }
    if (!response.parsed_output) {
      throw new HttpError(502, 'Claude’s answer came back unreadable')
    }
    const fields = { title, summary: summary ?? '', body }
    // Only what the app can find to replace, and that changes something
    return response.parsed_output.suggestions.filter(
      (item) =>
        item.original !== item.replacement &&
        fields[item.field].includes(item.original)
    )
  }
}

// For the dev server, where there’s no key: a mistake or two from the note
// itself, so the screen has something to show
export const fakeProofreader: Proofreader = async ({ body }) => {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  const found: Suggestion[] = []
  for (const [wrong, right, reason] of [
    ['color', 'colour', 'British spelling'],
    ["'", '’', 'Curly apostrophe'],
    ['teh', 'the', 'Typo'],
  ]) {
    const at = body.indexOf(wrong)
    if (at < 0) continue
    const start = Math.max(0, body.lastIndexOf(' ', at - 1) + 1)
    const end = body.indexOf(' ', at + wrong.length)
    const original = body.slice(start, end < 0 ? undefined : end)
    found.push({
      field: 'body',
      kind: wrong === "'" ? 'punctuation' : 'spelling',
      original,
      replacement: original.replace(wrong, right),
      reason,
    })
  }
  return found
}
