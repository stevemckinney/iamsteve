// Stands in for EmailOctopus, Cloudflare and Supabase, so a form can be sent
// and nobody hears of it. It’s loaded before Next, so what’s in .env.local
// can’t replace these
Object.assign(process.env, {
  EMAILOCTOPUS_API_URL: 'https://octopus.test/',
  EMAILOCTOPUS_API_KEY: 'test',
  EMAILOCTOPUS_LIST_ID: 'test',
  CLOUDFLARE_ACCOUNT_ID: 'test',
  CLOUDFLARE_EMAIL_TOKEN: 'test',
  CONTACT_TO: 'test@example.com',
  NEXT_PUBLIC_ENABLE_TURNSTILE: 'false',
  NEXT_PUBLIC_SUPABASE_URL: 'https://supabase.test',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test',
  NEXT_PUBLIC_DB_VIEWS_TABLE: 'views',
  NEXT_PUBLIC_ENABLE_VIEW_COUNTING: 'true',
})

const answers = {
  'octopus.test': (path, sent) => {
    if (path.endsWith('campaigns')) {
      const campaign = { id: '1', subject: 'A sample email', status: 'SENT' }
      return [200, { data: [{ ...campaign, sent_at: '2026-01-05T09:00:00Z' }] }]
    }
    if (sent.email_address?.startsWith('again')) {
      return [400, { error: { code: 'MEMBER_EXISTS_WITH_EMAIL_ADDRESS' } }]
    }
    if (sent.email_address?.startsWith('fail')) return [500, {}]
    return [200, { counts: { subscribed: 1234 } }]
  },
  'api.cloudflare.com': (path, sent) => [
    200,
    { success: !sent.reply_to?.startsWith('fail') },
  ],
  'supabase.test': () => [
    200,
    [{ slug: 'bento-layout-css-grid', view_count: 1234 }],
  ],
}

const real = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const { hostname, pathname } = new URL(
    input instanceof Request ? input.url : input
  )
  if (!answers[hostname]) return real(input, init)
  const [status, body] = answers[hostname](
    pathname,
    JSON.parse(init?.body || '{}')
  )
  return Response.json(body, { status })
}
