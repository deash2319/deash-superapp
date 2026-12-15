'use client'

import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { ThemeEntry } from '@/lib/theme/theme-entry'
import { PushEntry } from '@/lib/push/push-entry'
import { Button } from '@/lib/ui/button'
import { sendTestSummary } from '../../server/calendar.actions'

// The views a feedback note can be about.
const FEEDBACK_SCREENS = [
  { path: '/calendar', label: 'Agenda' },
  { path: '/calendar/week', label: 'Week' },
  { path: '/calendar/month', label: 'Month' },
] as const

/** Calendar settings: the daily summaries on this phone, and Feedback, which goes to Our Hub. */
export const CalendarSettingsScreen = () => (
  <div className="flex flex-col gap-6">
    <Button asChild variant="ghost" className="self-start">
      <Link href="/calendar">
        <ChevronLeftIcon aria-hidden />
        Agenda
      </Link>
    </Button>
    <h2 className="type-title">Settings</h2>
    <PushEntry
      appSlug="calendar"
      description="Get today's plans on this phone at 7:30 AM, and the next 7 days at 9 PM."
      onSendTest={sendTestSummary}
    />
    <ThemeEntry />

    <FeedbackEntry appSlug="calendar" screens={FEEDBACK_SCREENS} />
  </div>
)
