import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/lib/ui/button'

type DayNavProps = {
  title: ReactNode
  previousLabel: string
  nextLabel: string
  onPrevious: () => void
  onNext: () => void
  canGoBack: boolean
  canGoForward: boolean
}

/** Arrows either side of a title, for moving through days or weeks. */
export const MacrosDayNav = ({
  title,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
  canGoBack,
  canGoForward,
}: DayNavProps) => (
  <div className="flex items-center justify-between gap-2">
    <Button
      variant="ghost"
      size="icon"
      aria-label={previousLabel}
      disabled={!canGoBack}
      onClick={onPrevious}
    >
      <ChevronLeftIcon />
    </Button>
    <div className="min-w-0 flex-1 text-center text-sm font-semibold">{title}</div>
    <Button
      variant="ghost"
      size="icon"
      aria-label={nextLabel}
      disabled={!canGoForward}
      onClick={onNext}
    >
      <ChevronRightIcon />
    </Button>
  </div>
)
