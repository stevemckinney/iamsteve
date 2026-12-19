import { NextResponse } from 'next/server'
import { z } from 'zod'

const API_URL = process.env.EMAILOCTOPUS_API_URL
const API_KEY = process.env.EMAILOCTOPUS_API_KEY
const LIST_ID = process.env.EMAILOCTOPUS_LIST_ID

const subscribeSchema = z.object({
  email: z.string().trim().email().max(254),
  name: z.string().trim().max(120).optional().default(''),
  source: z.string().trim().max(120).optional().default(''),
})

export const POST = async (req) => {
  if (!API_URL || !API_KEY || !LIST_ID) {
    return NextResponse.json(
      { error: 'Subscription service is unavailable' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  let body
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const parsed = subscribeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide a valid email address' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const { email, name, source } = parsed.data

  const config = {
    api_key: API_KEY,
    email_address: email,
    fields: {
      FirstName: name,
      Source: source,
    },
    status: 'PENDING',
  }

  const API_ROUTE = `${API_URL}lists/${LIST_ID}/contacts`

  try {
    const res = await fetch(API_ROUTE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(config),
    })

    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }

    if (res.ok) {
      return NextResponse.json(
        { success: true },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    } else if (data?.error?.code === 'MEMBER_EXISTS_WITH_EMAIL_ADDRESS') {
      return NextResponse.json(
        { error: 'MEMBER_EXISTS_WITH_EMAIL_ADDRESS' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      )
    } else {
      if (process.env.NODE_ENV !== 'production') {
        console.error(
          'Subscription error:',
          data?.error?.message || 'Unknown error'
        )
      }
      return NextResponse.json(
        { error: 'Subscription failed' },
        {
          status: res.status >= 400 ? res.status : 500,
          headers: { 'Cache-Control': 'no-store' },
        }
      )
    }
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Subscription error:', error.message)
    }
    return NextResponse.json(
      { error: 'Subscription failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
