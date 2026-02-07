const MICROSOFT_AUTH_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize'
const MICROSOFT_TOKEN_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/token'

const SCOPES = ['Calendars.Read', 'User.Read', 'offline_access']

function getRedirectUri() {
  return `${process.env.NEXT_PUBLIC_SITE_URL}/api/calendar/outlook/callback`
}

function getClientId() {
  const clientId = process.env.MICROSOFT_CLIENT_ID
  if (!clientId) {
    throw new Error('MICROSOFT_CLIENT_ID not configured')
  }
  return clientId
}

function getClientSecret() {
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET
  if (!clientSecret) {
    throw new Error('MICROSOFT_CLIENT_SECRET not configured')
  }
  return clientSecret
}

export function getOutlookAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: getClientId(),
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    scope: SCOPES.join(' '),
    state,
    response_mode: 'query',
    prompt: 'consent',
  })

  return `${MICROSOFT_AUTH_URL}?${params.toString()}`
}

export async function getOutlookTokensFromCode(code: string): Promise<{
  access_token: string
  refresh_token: string
  expires_in: number
}> {
  const body = new URLSearchParams({
    client_id: getClientId(),
    client_secret: getClientSecret(),
    code,
    redirect_uri: getRedirectUri(),
    grant_type: 'authorization_code',
  })

  const response = await fetch(MICROSOFT_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!response.ok) {
    const errorData = await response.text()
    throw new Error(`Microsoft token exchange failed: ${errorData}`)
  }

  return response.json()
}

export async function refreshOutlookToken(refreshToken: string): Promise<{
  access_token: string
  refresh_token: string
  expires_in: number
}> {
  const body = new URLSearchParams({
    client_id: getClientId(),
    client_secret: getClientSecret(),
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
    scope: SCOPES.join(' '),
  })

  const response = await fetch(MICROSOFT_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!response.ok) {
    const errorData = await response.text()
    throw new Error(`Microsoft token refresh failed: ${errorData}`)
  }

  return response.json()
}
