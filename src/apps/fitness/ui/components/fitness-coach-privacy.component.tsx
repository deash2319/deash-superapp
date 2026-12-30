import { SparklesIcon } from 'lucide-react'

/** Said next to every coach button: what is sent, and that Google may keep it. */
export const CoachPrivacy = () => (
  <p className="flex items-start gap-2 type-caption">
    <SparklesIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
    The coach runs on Google&apos;s free Gemini plan, and Google may keep what is sent. It gets your
    lifts, sets, cardio, body weight, maxes, the injured areas, what you type here and, when you
    plan with it, how you said your body feels. Never your notes about an injury.
  </p>
)
