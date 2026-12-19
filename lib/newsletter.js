const FALLBACK_SUBSCRIBER_COUNT = 700

export async function getNewsletterCount() {
  const apiUrl = process.env.EMAILOCTOPUS_API_URL
  const apiKey = process.env.EMAILOCTOPUS_API_KEY
  const listId = process.env.EMAILOCTOPUS_LIST_ID

  if (!apiUrl || !apiKey || !listId) {
    return { count: FALLBACK_SUBSCRIBER_COUNT, fallback: true }
  }

  try {
    const res = await fetch(`${apiUrl}lists/${listId}?api_key=${apiKey}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      next: { revalidate: 86400 },
    })

    if (!res.ok) {
      return { count: FALLBACK_SUBSCRIBER_COUNT, fallback: true }
    }

    const data = await res.json()
    const subscribed = data?.counts?.subscribed
    if (typeof subscribed === 'number' && subscribed > 0) {
      return { count: subscribed, fallback: false }
    }

    return { count: FALLBACK_SUBSCRIBER_COUNT, fallback: true }
  } catch {
    return { count: FALLBACK_SUBSCRIBER_COUNT, fallback: true }
  }
}

export async function getSentCampaigns() {
  const apiUrl = process.env.EMAILOCTOPUS_API_URL
  const apiKey = process.env.EMAILOCTOPUS_API_KEY

  if (!apiUrl || !apiKey) {
    return { campaigns: [], error: 'API configuration missing', status: 500 }
  }

  try {
    const res = await fetch(`${apiUrl}campaigns?api_key=${apiKey}&limit=12`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      next: { revalidate: 3600 },
    })

    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }

    if (!res.ok) {
      return {
        campaigns: [],
        error: 'Failed to fetch campaigns',
        status: res.status,
      }
    }

    const campaigns = Array.isArray(data?.data)
      ? data.data
          .filter((campaign) => campaign.status === 'SENT')
          .map((campaign) => ({
            id: campaign.id,
            subject: campaign.subject,
            sent_at: campaign.sent_at,
          }))
      : []

    return { campaigns, error: null, status: 200 }
  } catch {
    return { campaigns: [], error: 'Failed to fetch campaigns', status: 500 }
  }
}
