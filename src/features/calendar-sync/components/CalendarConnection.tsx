'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface CalendarConnectionProps {
  isConnected: boolean
  connectedEmail?: string
  connectedProvider?: 'google' | 'outlook' | null
  lastSyncedAt?: Date
}

export function CalendarConnection({
  isConnected,
  connectedEmail,
  connectedProvider,
  lastSyncedAt,
}: CalendarConnectionProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [syncResult, setSyncResult] = useState<{
    created: number
    updated: number
    deleted: number
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleConnect = (provider: 'google' | 'outlook') => {
    if (isConnected && connectedProvider && connectedProvider !== provider) {
      const confirmed = confirm(
        `This will disconnect your ${connectedProvider === 'google' ? 'Google' : 'Outlook'} calendar and connect ${provider === 'google' ? 'Google' : 'Outlook'} instead. Continue?`,
      )
      if (!confirmed) return
    }
    window.location.href = `/api/calendar/${provider}/connect`
  }

  const handleDisconnect = async () => {
    if (!connectedProvider) return
    if (!confirm('Are you sure you want to disconnect your calendar?')) {
      return
    }

    setIsLoading(true)
    try {
      const res = await fetch(`/api/calendar/${connectedProvider}/disconnect`, {
        method: 'POST',
      })

      if (res.ok) {
        router.refresh()
      }
    } catch (error) {
      console.error('Error disconnecting:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSync = async () => {
    setIsLoading(true)
    setSyncResult(null)
    setError(null)

    try {
      const res = await fetch('/api/calendar/sync', {
        method: 'POST',
      })

      const data = await res.json()

      if (res.ok) {
        setSyncResult({
          created: data.created,
          updated: data.updated,
          deleted: data.deleted,
        })
        router.refresh()
      } else {
        setError(data.error || 'Failed to sync calendar')
      }
    } catch (err) {
      console.error('Error syncing:', err)
      setError('Network error. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const providerLabel = connectedProvider === 'outlook' ? 'Microsoft Outlook' : 'Google Calendar'

  if (isConnected && connectedProvider) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
              {connectedProvider === 'outlook' ? <OutlookCalendarIcon /> : <GoogleCalendarIcon />}
            </div>
            <div>
              <p className="font-medium">{providerLabel}</p>
              <p className="text-sm text-muted-foreground">
                Connected as {connectedEmail}
              </p>
            </div>
          </div>
          <Badge variant="default">Connected</Badge>
        </div>

        {lastSyncedAt && (
          <p className="text-sm text-muted-foreground">
            Last synced: {lastSyncedAt.toLocaleString()}
          </p>
        )}

        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </div>
        )}

        {syncResult && (
          <div className="rounded-lg bg-muted p-3 text-sm">
            Sync complete: {syncResult.created} created, {syncResult.updated} updated,{' '}
            {syncResult.deleted} removed
          </div>
        )}

        <div className="flex gap-2">
          <Button onClick={handleSync} disabled={isLoading} className="flex-1">
            {isLoading ? 'Syncing...' : 'Sync Now'}
          </Button>
          <Button
            variant="outline"
            onClick={handleDisconnect}
            disabled={isLoading}
          >
            Disconnect
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          onClick={() => handleConnect('google')}
          className="flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:bg-muted/50"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            <GoogleCalendarIcon />
          </div>
          <div>
            <p className="font-medium">Google Calendar</p>
            <p className="text-sm text-muted-foreground">
              Connect your Google account
            </p>
          </div>
        </button>

        <button
          onClick={() => handleConnect('outlook')}
          className="flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:bg-muted/50"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            <OutlookCalendarIcon />
          </div>
          <div>
            <p className="font-medium">Microsoft Outlook</p>
            <p className="text-sm text-muted-foreground">
              Connect your Outlook account
            </p>
          </div>
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}
    </div>
  )
}

function GoogleCalendarIcon() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24">
      <path
        fill="currentColor"
        d="M19.5 22h-15A2.5 2.5 0 0 1 2 19.5v-15A2.5 2.5 0 0 1 4.5 2h15A2.5 2.5 0 0 1 22 4.5v15a2.5 2.5 0 0 1-2.5 2.5zM9.5 7H7v2h2.5V7zm0 4H7v2h2.5v-2zm0 4H7v2h2.5v-2zm4 0h-2v2h2v-2zm0-4h-2v2h2v-2zm0-4h-2v2h2V7zm4 8h-2v2h2v-2zm0-4h-2v2h2v-2zm0-4h-2v2h2V7z"
      />
    </svg>
  )
}

function OutlookCalendarIcon() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24">
      <path
        fill="currentColor"
        d="M21.5 3h-7.25V1.5h-1.5V3H2.5A1.5 1.5 0 0 0 1 4.5v15A1.5 1.5 0 0 0 2.5 21h19a1.5 1.5 0 0 0 1.5-1.5v-15A1.5 1.5 0 0 0 21.5 3zM8.25 17.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm12.25-1h-5.75v-1.25h5.75v1.25zm0-3h-5.75v-1.25h5.75v1.25zm0-3h-5.75V9.25h5.75v1.25zM8.25 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0 4.75a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5z"
      />
    </svg>
  )
}
