import type { CalendarEvent } from '@/lib/google/calendar'

const GRAPH_API_BASE = 'https://graph.microsoft.com/v1.0'

interface MicrosoftEvent {
  id: string
  subject: string | null
  bodyPreview: string | null
  body?: { content: string; contentType: string }
  start: { dateTime: string; timeZone: string }
  end: { dateTime: string; timeZone: string }
  isAllDay: boolean
  attendees: Array<{
    emailAddress: { address: string; name: string }
    status: { response: string }
  }>
  location?: { displayName: string }
}

export async function getOutlookCalendarEvents(
  accessToken: string,
  options: {
    timeMin?: Date
    timeMax?: Date
    maxResults?: number
  } = {},
): Promise<CalendarEvent[]> {
  const now = new Date()
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

  const startDateTime = (options.timeMin || now).toISOString()
  const endDateTime = (options.timeMax || thirtyDaysFromNow).toISOString()
  const top = options.maxResults || 100

  const params = new URLSearchParams({
    startDateTime,
    endDateTime,
    $top: top.toString(),
    $orderby: 'start/dateTime',
    $select: 'id,subject,bodyPreview,body,start,end,isAllDay,attendees,location',
  })

  const response = await fetch(
    `${GRAPH_API_BASE}/me/calendarView?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    },
  )

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Microsoft Graph API error (${response.status}): ${errorText}`)
  }

  const data = await response.json()
  const events: MicrosoftEvent[] = data.value || []

  return events
    .filter((event) => !event.isAllDay)
    .map((event) => ({
      id: event.id,
      summary: event.subject || null,
      description: event.bodyPreview || null,
      start: new Date(event.start.dateTime + 'Z'),
      end: new Date(event.end.dateTime + 'Z'),
      attendees: (event.attendees || []).map((a) => ({
        email: a.emailAddress.address,
        displayName: a.emailAddress.name || undefined,
        responseStatus: a.status?.response || undefined,
      })),
      location: event.location?.displayName || undefined,
    }))
}

export async function getOutlookUserInfo(accessToken: string): Promise<{
  email: string | null
  name: string | null
}> {
  const response = await fetch(`${GRAPH_API_BASE}/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Microsoft Graph /me error (${response.status}): ${errorText}`)
  }

  const data = await response.json()
  return {
    email: data.mail || data.userPrincipalName || null,
    name: data.displayName || null,
  }
}
