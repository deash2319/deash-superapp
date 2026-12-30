'use client'

import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { PushEntry } from '@/lib/push/push-entry'
import { Button } from '@/lib/ui/button'
import { CalendarBadges } from '../components/calendar-badges.component'
import { CalendarDaysSetting } from '../components/calendar-days-setting.component'
import { CalendarLaptopLayout } from '../components/calendar-laptop-layout.component'
import { sendTestSummary } from '../../server/calendar.actions'

// The views a feedback note can be about.
const FEEDBACK_SCREENS = [
  { path: '/calendar', label: 'List' },
  { path: '/calendar/week', label: 'Week' },
  { path: '/calendar/month', label: 'Month' },
] as const

/**
 * Calendar settings: the daily summaries on this phone, the badges, what each day says, how it
 * looks on a laptop, and Feedback, which goes to Our Hub.
 */
export const CalendarSettingsScreen = () => (
  // In the wide layout the page itself does not scroll, so this does, in the middle.
  <div className="flex flex-col gap-6 lg:relative lg:mx-auto lg:min-h-0 lg:w-full lg:max-w-lg lg:overflow-y-auto lg:p-1">
    <Button asChild variant="ghost" className="self-start">
      <Link href="/calendar">
        <ChevronLeftIcon aria-hidden />
        List
      </Link>
    </Button>
    <h2 className="type-title">Settings</h2>
    <PushEntry
      appSlug="calendar"
      description="Get today's plans on this phone at 7:30 AM, and the next 7 days at 9 PM, your time."
      onSendTest={sendTestSummary}
    />
    <CalendarBadges />
    <CalendarDaysSetting />
    <CalendarLaptopLayout />
    <FeedbackEntry appSlug="calendar" screens={FEEDBACK_SCREENS} />
  </div>
)
