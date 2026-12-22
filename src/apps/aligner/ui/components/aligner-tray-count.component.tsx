'use client'

import { MinusIcon, PlusIcon } from 'lucide-react'
import { treatmentProgress, type Treatment } from '../../domain/aligner-treatment.entity'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'

type AlignerTrayCountProps = {
  treatment: Treatment
  /** Left out while viewing someone else's treatment, so the total can't be changed. */
  onChange?: (by: number) => void
}

/** The total number of trays, with a dot for each: done, in use, or still to come. */
export const AlignerTrayCount = ({ treatment, onChange }: AlignerTrayCountProps) => {
  const { traysDone } = treatmentProgress(treatment)
  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Total trays</h3>
        <div className="flex items-center gap-1">
          {onChange && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="One tray fewer"
              disabled={treatment.totalTrays <= treatment.currentTray}
              onClick={() => onChange(-1)}
            >
              <MinusIcon />
            </Button>
          )}
          <span className="w-8 text-center font-bold" aria-live="polite">
            {treatment.totalTrays}
          </span>
          {onChange && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="One tray more"
              onClick={() => onChange(1)}
            >
              <PlusIcon />
            </Button>
          )}
        </div>
      </div>
      <div aria-hidden className="flex flex-wrap gap-1.5">
        {Array.from({ length: treatment.totalTrays }, (_, index) => {
          const number = index + 1
          return (
            <span
              key={number}
              className={cn(
                'size-3 rounded-full',
                number < treatment.currentTray && 'bg-primary',
                number === treatment.currentTray && 'bg-(--aligner-highlight)',
                number > treatment.currentTray && 'bg-(--aligner-track)',
              )}
            />
          )
        })}
      </div>
      <p className="type-caption">
        {traysDone} done · {treatment.totalTrays - treatment.currentTray} to go
      </p>
    </>
  )
}
