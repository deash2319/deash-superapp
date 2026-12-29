'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { GlassPanel } from '@/lib/ui/glass-panel'
import type { PushBrowser } from './push-browser'
import { removePushSubscription, savePushSubscription } from './push.actions'
import { usePush, type PushServer, type PushStatus } from './use-push.hook'

const SERVER: PushServer = { save: savePushSubscription, remove: removePushSubscription }

type PushEntryProps = {
  appSlug: string
  /** What the reminders are for, in one or two sentences. */
  description: string
  /** Sends a test notification to the signed-in person's phones; true when one went out. */
  onSendTest?: () => Promise<boolean>
  /** Defaults to NEXT_PUBLIC_VAPID_PUBLIC_KEY; tests pass their own. */
  publicKey?: string
  server?: PushServer
  browser?: () => PushBrowser
}

const STATUS_TEXT: Record<Exclude<PushStatus, 'off'>, string> = {
  checking: 'Checking this phone…',
  'not-configured': "Reminders aren't set up on the server yet.",
  unsupported: "This browser can't show notifications.",
  'needs-install':
    'On iPhone, add this app to your Home Screen first (Share, then Add to Home Screen), then open it from there to turn reminders on.',
  blocked:
    'Notifications are blocked for this app. Allow them in your phone’s Settings, under Notifications, then come back here.',
  on: 'Reminders are on for this phone.',
}

const TestButton = ({ onSendTest }: { onSendTest: () => Promise<boolean> }) => {
  const [result, setResult] = useState<'sending' | 'sent' | 'failed' | null>(null)
  const send = async () => {
    setResult('sending')
    setResult((await onSendTest().catch(() => false)) ? 'sent' : 'failed')
  }
  return (
    <>
      <Button variant="secondary" onClick={send} disabled={result === 'sending'}>
        Send a test
      </Button>
      {result === 'sent' && (
        <p role="status" className="type-caption">
          Sent. It should show on this phone in a few seconds.
        </p>
      )}
      {result === 'failed' && (
        <p role="alert" className="type-caption">
          The test didn&apos;t send. Try turning reminders off and on again.
        </p>
      )}
    </>
  )
}

/**
 * The Reminders section of a mini-app's Settings: turns notifications on or off for this
 * phone. On iPhone, notifications only work in the app opened from its Home Screen icon.
 */
export const PushEntry = ({
  appSlug,
  description,
  onSendTest,
  publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  server = SERVER,
  browser,
}: PushEntryProps) => {
  const { status, busy, error, turnOn, turnOff } = usePush({
    appSlug,
    publicKey,
    server,
    browser,
  })

  return (
    <GlassPanel
      as="section"
      isFramed
      aria-labelledby="reminders-heading"
      className="flex flex-col gap-2 rounded-lg border p-4"
    >
      <h2 id="reminders-heading" className="type-heading">
        Reminders
      </h2>
      <p className="type-caption">{description}</p>
      {status !== 'off' && <p className="type-body">{STATUS_TEXT[status]}</p>}
      {status === 'off' && (
        <Button onClick={turnOn} disabled={busy}>
          Turn on reminders
        </Button>
      )}
      {status === 'on' && (
        <>
          {onSendTest && <TestButton onSendTest={onSendTest} />}
          <Button variant="ghost" onClick={turnOff} disabled={busy}>
            Turn off reminders
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="type-caption">
          {error}
        </p>
      )}
    </GlassPanel>
  )
}
