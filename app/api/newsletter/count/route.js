import { NextResponse } from 'next/server'
import { getNewsletterCount } from '@/lib/newsletter'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

export const GET = async () => {
  const { count, fallback } = await getNewsletterCount()

  return NextResponse.json(
    { count },
    {
      status: 200,
      headers: {
        ...corsHeaders,
        'Cache-Control': fallback
          ? 'no-store'
          : 'public, s-maxage=86400, stale-while-revalidate=172800',
      },
    }
  )
}

export const OPTIONS = async () => {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  })
}
