import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { getUserByClerkId, updateLastCalendarSync, updateCalendarConnection } from '@/features/auth/server/user-service'
import { getCalendarEvents } from '@/lib/google/calendar'
import { getOutlookCalendarEvents } from '@/lib/outlook/calendar'
import { refreshOutlookToken } from '@/lib/outlook/oauth'
import { syncCalendarEvents } from '@/features/appointments/server/appointment-service'

export async function POST() {
  try {
    console.log('Starting unified calendar sync...')
    const { userId } = await auth()

    if (!userId) {
      console.log('Sync failed: No user ID')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('Getting user from Firestore...')
    const user = await getUserByClerkId(userId)
    if (!user) {
      console.log('Sync failed: User not found in Firestore')
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const provider = user.calendarProvider
    const accessToken = user.calendarAccessToken
    const refreshToken = user.calendarRefreshToken

    console.log('User found:', { id: user.id, calendarConnected: user.calendarConnected, provider })

    if (!user.calendarConnected || !accessToken || !refreshToken || !provider) {
      console.log('Sync failed: Calendar not connected or missing tokens')
      return NextResponse.json(
        { error: 'Calendar not connected' },
        { status: 400 },
      )
    }

    const timeMin = new Date()
    const timeMax = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

    let events
    if (provider === 'google') {
      console.log('Fetching events from Google Calendar...')
      events = await getCalendarEvents(accessToken, refreshToken, {
        timeMin,
        timeMax,
        maxResults: 100,
      })
    } else if (provider === 'outlook') {
      console.log('Fetching events from Outlook Calendar...')
      try {
        events = await getOutlookCalendarEvents(accessToken, {
          timeMin,
          timeMax,
          maxResults: 100,
        })
      } catch (error: unknown) {
        // Handle expired token - refresh and retry
        const errorMessage = error instanceof Error ? error.message : String(error)
        if (errorMessage.includes('401')) {
          console.log('Outlook token expired, refreshing...')
          const newTokens = await refreshOutlookToken(refreshToken)
          await updateCalendarConnection(user.id, 'outlook', {
            accessToken: newTokens.access_token,
            refreshToken: newTokens.refresh_token,
            expiresAt: new Date(Date.now() + newTokens.expires_in * 1000),
            email: user.calendarEmail,
          })
          events = await getOutlookCalendarEvents(newTokens.access_token, {
            timeMin,
            timeMax,
            maxResults: 100,
          })
        } else {
          throw error
        }
      }
    } else {
      return NextResponse.json(
        { error: `Unsupported calendar provider: ${provider}` },
        { status: 400 },
      )
    }

    console.log(`Found ${events.length} events from ${provider} Calendar`)

    // Sync events to Firestore
    console.log('Syncing events to Firestore...')
    const result = await syncCalendarEvents(user.id, events, provider)
    console.log('Sync result:', result)

    // Update last sync time
    await updateLastCalendarSync(user.id)
    console.log('Calendar sync completed successfully')

    return NextResponse.json({
      success: true,
      ...result,
      totalEvents: events.length,
    })
  } catch (error) {
    console.error('Error syncing calendar:', error)
    return NextResponse.json(
      { error: 'Failed to sync calendar' },
      { status: 500 },
    )
  }
}
