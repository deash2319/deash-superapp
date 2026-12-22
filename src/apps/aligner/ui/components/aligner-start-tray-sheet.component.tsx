'use client'

import { trayRecaps, type CalendarInput } from '../../domain/aligner-calendar.entity'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { recapParts } from './aligner-tray-list.component'

type AlignerStartTraySheetProps = {
  input: CalendarInput
  isOpen: boolean
  onClose: () => void
  onStart: () => void
}

/**
 * Asks before starting the next tray, with how the tray being finished went. The recap counts
 * finished days only, since today will belong to the new tray.
 */
export const AlignerStartTraySheet = ({
  input,
  isOpen,
  onClose,
  onStart,
}: AlignerStartTraySheetProps) => {
  const current = input.treatment.currentTray
  const next = current + 1
  const recap = trayRecaps(input).find(({ tray }) => tray === current)
  const parts = recap && recapParts(recap)

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title={`Start tray ${next}?`}
      description={parts ? `Tray ${current}: ${parts.days} · ${parts.average}` : undefined}
    >
      <div className="flex flex-col gap-2">
        <Button size="block" onClick={onStart}>
          Start tray {next}
        </Button>
        <Button size="block" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  )
}
