import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { kinds, kindsOf, siteOf, type Kind } from '../shared/kinds'
import type { Answer, Proofread, Question, Suggestion } from '../shared/types'
import { HttpError } from './http'

export interface Proofreader {
  read: (input: Proofread) => Promise<Suggestion[]>
  // About one suggestion: Claude answers, and makes the change again
  ask: (input: Question) => Promise<Answer>
}

// Such as “notes and posts for iamsteve.me, a blog about …”
function siteFor(kind: Kind) {
  const { name, about } = siteOf(kind)
  const written = kindsOf(kinds[kind].site).map((each) => `${each}s`)
  return `${written.join(' and ')} for ${name}, ${about}`
}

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

const system = (kind: Kind) => `You proofread ${siteFor(
  kind
)}, before they’re published. You get the title, summary and Markdown body.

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

const answer = z.object({ answer: z.string(), replacement: z.string() })

const askSystem = (kind: Kind) => `You proofread ${siteFor(
  kind
)}, and suggested a change to one before it’s published. The writer has a question about that suggestion.

Answer as an editor would, plainly, in a sentence or two. Then give the change again as it should now be: a replacement for the same original text that takes in what the writer said. Keep to their voice and the site’s rules: British English, curly quotes and apostrophes (’ “ ” ‘), an en dash (–) for ranges. Your answer follows the same rules. If they’d rather keep what they wrote, or it was right all along, the replacement is the original, unchanged.`

// Reads a note through Claude and returns what it would change, for the
// writer to take or leave before publishing
export function createProofreader(apiKey: string): Proofreader {
  const client = new Anthropic({ apiKey })
  const read: Proofreader['read'] = async ({
    kind = 'note',
    title,
    summary,
    body,
  }) => {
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
        system: system(kind),
        messages: [{ role: 'user', content: note({ title, summary, body }) }],
      })
      .catch(failed)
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

  const ask: Proofreader['ask'] = async (input) => {
    const { suggestion } = input
    const earlier = input.thread
      .map(
        (turn) =>
          `<question>${turn.question}</question>\n<answer>${turn.answer}</answer>`
      )
      .join('\n')
    const response = await client.beta.messages
      .parse({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: {
          effort: 'medium',
          format: betaZodOutputFormat(answer),
        },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: askSystem(input.kind ?? 'note'),
        messages: [
          {
            role: 'user',
            content: `${note(input)}\n\n<suggestion field="${
              suggestion.field
            }" reason="${suggestion.reason}">\n<original>${
              suggestion.original
            }</original>\n<replacement>${
              suggestion.replacement
            }</replacement>\n</suggestion>\n\n${
              earlier ? `<earlier>\n${earlier}\n</earlier>\n\n` : ''
            }<question>${input.question}</question>`,
          },
        ],
      })
      .catch(failed)
    if (response.stop_reason === 'refusal') {
      throw new HttpError(502, 'Claude wouldn’t answer that')
    }
    if (!response.parsed_output) {
      throw new HttpError(502, 'Claude’s answer came back unreadable')
    }
    const reply = response.parsed_output
    return {
      answer: reply.answer,
      replacement: reply.replacement || suggestion.original,
    }
  }

  return { read, ask }
}

function note({ title, summary, body }: Proofread) {
  return `<title>${title}</title>\n<summary>${
    summary ?? ''
  }</summary>\n<body>\n${body}\n</body>`
}

// Anthropic’s errors, as the app shows them
function failed(error: unknown): never {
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
}

// For the dev server, where there’s no key: a mistake or two from the note
// itself, so the screen has something to show
async function fakeRead({ body }: Proofread) {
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

export const fakeProofreader: Proofreader = {
  read: fakeRead,
  ask: async ({ suggestion }) => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    return {
      answer:
        'The dev server only pretends to proofread, so it can’t rethink this. With ANTHROPIC_API_KEY in .dev.vars, Claude answers here.',
      replacement: suggestion.replacement,
    }
  },
}
