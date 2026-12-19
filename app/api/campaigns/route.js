import { NextResponse } from 'next/server'
import { getSentCampaigns } from '@/lib/newsletter'

export const GET = async () => {
  const { campaigns, error, status } = await getSentCampaigns()

  if (error) {
    return NextResponse.json(
      { error },
      { status, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  return NextResponse.json(
    { data: campaigns },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    }
  )
}
