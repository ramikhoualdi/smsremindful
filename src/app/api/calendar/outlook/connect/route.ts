import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { getOutlookAuthUrl } from '@/lib/outlook/oauth'

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth()

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get optional redirect parameter
    const redirectTo = request.nextUrl.searchParams.get('redirect') || '/dashboard/settings'

    // Create state with user ID and redirect URL for callback
    const state = Buffer.from(JSON.stringify({
      clerkId: userId,
      redirectTo,
    })).toString('base64')

    const authUrl = getOutlookAuthUrl(state)

    return NextResponse.redirect(authUrl)
  } catch (error) {
    console.error('Error initiating Outlook OAuth:', error)
    return NextResponse.json(
      { error: 'Failed to initiate OAuth' },
      { status: 500 },
    )
  }
}
