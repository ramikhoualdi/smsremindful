import { auth, currentUser } from '@clerk/nextjs/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CalendarConnection } from '@/features/calendar-sync/components/CalendarConnection'
import { ClinicInfoForm } from '@/features/settings/components/ClinicInfoForm'
import { TestSMS } from '@/features/sms/components/TestSMS'
import { getOrCreateUser } from '@/features/auth/server/user-service'

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>
}) {
  const { userId } = await auth()
  const clerkUser = await currentUser()
  const params = await searchParams

  if (!userId || !clerkUser) {
    return null
  }

  // Get or create user in Firestore
  const user = await getOrCreateUser(
    userId,
    clerkUser.emailAddresses[0]?.emailAddress || '',
    clerkUser.fullName || clerkUser.firstName || ''
  )

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-muted-foreground">
          Manage your clinic profile and integrations
        </p>
      </div>

      {params.success === 'calendar_connected' && (
        <div className="rounded-lg bg-green-50 p-4 text-green-800 dark:bg-green-900/20 dark:text-green-400">
          Calendar connected successfully! Click &quot;Sync Now&quot; to import your appointments.
        </div>
      )}

      {params.error && (
        <div className="rounded-lg bg-red-50 p-4 text-red-800 dark:bg-red-900/20 dark:text-red-400">
          {getErrorMessage(params.error)}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Clinic Information</CardTitle>
          <CardDescription>
            This information is used in your SMS templates
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ClinicInfoForm
            initialClinicName={user.clinicName || ''}
            initialClinicPhone={user.clinicPhone || ''}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Calendar Integration</CardTitle>
          <CardDescription>
            Connect your calendar to automatically sync appointments
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CalendarConnection
            isConnected={user.calendarConnected}
            connectedEmail={user.calendarEmail || user.googleEmail}
            connectedProvider={user.calendarProvider}
            lastSyncedAt={user.lastCalendarSync}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Test SMS</CardTitle>
          <CardDescription>
            Send a test message to verify your SMS integration is working
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TestSMS />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Danger Zone</CardTitle>
          <CardDescription>
            Irreversible actions for your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive">Delete Account</Button>
        </CardContent>
      </Card>
    </div>
  )
}

function getErrorMessage(error: string): string {
  switch (error) {
    case 'oauth_denied':
      return 'You denied calendar access. Please try again if you want to connect.'
    case 'missing_params':
      return 'Invalid OAuth response. Please try connecting again.'
    case 'invalid_state':
      return 'Security validation failed. Please try connecting again.'
    case 'user_mismatch':
      return 'User session mismatch. Please sign in again and try connecting.'
    case 'missing_tokens':
      return 'Failed to get access tokens. Please try again.'
    case 'callback_failed':
      return 'Failed to complete the connection. Please try again.'
    default:
      return 'An error occurred. Please try again.'
  }
}
