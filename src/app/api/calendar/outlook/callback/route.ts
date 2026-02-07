import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { getOutlookTokensFromCode } from '@/lib/outlook/oauth'
import { getOutlookUserInfo } from '@/lib/outlook/calendar'
import { getOrCreateUser, updateCalendarConnection } from '@/features/auth/server/user-service'

export async function GET(request: NextRequest) {
  // Default redirect location
  let redirectTo = '/dashboard/settings'

  try {
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const error = searchParams.get('error')

    // Handle OAuth errors
    if (error) {
      console.error('Outlook OAuth error:', error)
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=oauth_denied`, request.url),
      )
    }

    if (!code || !state) {
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=missing_params`, request.url),
      )
    }

    // Verify state contains valid user info
    let stateData: { clerkId: string; redirectTo?: string }
    try {
      stateData = JSON.parse(Buffer.from(state, 'base64').toString())
      if (stateData.redirectTo) {
        redirectTo = stateData.redirectTo
      }
    } catch {
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=invalid_state`, request.url),
      )
    }

    // Verify current user matches state
    const { userId: currentUserId } = await auth()
    if (!currentUserId || currentUserId !== stateData.clerkId) {
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=user_mismatch`, request.url),
      )
    }

    // Exchange code for tokens
    console.log('Exchanging Outlook code for tokens...')
    let tokens
    try {
      tokens = await getOutlookTokensFromCode(code)
      console.log('Outlook tokens received:', { hasAccessToken: !!tokens.access_token, hasRefreshToken: !!tokens.refresh_token })
    } catch (tokenError) {
      console.error('Outlook token exchange failed:', tokenError)
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=token_exchange_failed`, request.url),
      )
    }

    if (!tokens.access_token || !tokens.refresh_token) {
      console.error('Missing tokens from Microsoft:', tokens)
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=missing_tokens`, request.url),
      )
    }

    // Get user's Outlook email
    console.log('Getting Outlook user info...')
    let outlookUser
    try {
      outlookUser = await getOutlookUserInfo(tokens.access_token)
      console.log('Outlook user:', outlookUser.email)
    } catch (userInfoError) {
      console.error('Failed to get Outlook user info:', userInfoError)
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=user_info_failed`, request.url),
      )
    }

    // Get or create user in Firestore
    console.log('Getting/creating user in Firestore...')
    let user
    try {
      user = await getOrCreateUser(
        currentUserId,
        outlookUser.email || '',
        outlookUser.name || '',
      )
      console.log('User ID:', user.id)
    } catch (firestoreError) {
      console.error('Firestore user operation failed:', firestoreError)
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=firestore_user_failed`, request.url),
      )
    }

    // Update calendar connection (auto-disconnects previous provider via updateCalendarConnection)
    console.log('Updating Outlook calendar connection...')
    try {
      await updateCalendarConnection(user.id, 'outlook', {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
        email: outlookUser.email || undefined,
      })
      console.log('Outlook calendar connection updated successfully')
    } catch (updateError) {
      console.error('Failed to update calendar connection:', updateError)
      return NextResponse.redirect(
        new URL(`${redirectTo}?error=update_connection_failed`, request.url),
      )
    }

    // Redirect back to the original page with success
    return NextResponse.redirect(
      new URL(`${redirectTo}?success=calendar_connected`, request.url),
    )
  } catch (error) {
    console.error('Unexpected error in Outlook OAuth callback:', error)
    return NextResponse.redirect(
      new URL(`${redirectTo}?error=callback_failed`, request.url),
    )
  }
}
