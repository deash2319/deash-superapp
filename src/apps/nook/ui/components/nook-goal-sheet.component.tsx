'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { SUGGESTED_GOAL } from '../../domain/nook.constants'
import { goalSchema } from '../../domain/nook-goal.entity'
import { useNookStore } from '../hooks/use-nook-store.hook'
import { NookField, wholeNumber } from './nook-field.component'
import { NookFormSheet } from './nook-form-sheet.component'

type NookGoalSheetProps = {
  year: number
  /** The goal set already, or null. */
  books: number | null
  isOpen: boolean
  onClose: () => void
}

/** How many books to finish in a year. */
export const NookGoalSheet = ({ year, books, isOpen, onClose }: NookGoalSheetProps) => {
  const { run } = useNookStore()
  const [typed, setTyped] = useState(String(books ?? SUGGESTED_GOAL))
  const goal = { year, books: wholeNumber(typed) ?? 0 }
  const save = (event: FormEvent) => {
    event.preventDefault()
    onClose()
    void run((app) => app.saveGoal(goal), { success: `Goal for ${year} saved` })
  }
  return (
    <NookFormSheet title={`Goal for ${year}`} isOpen={isOpen} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-5">
        <NookField
          label="Books to finish"
          inputMode="numeric"
          autoFocus
          fieldClassName="font-(family-name:--nook-serif) h-14 text-4xl"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
        <Button type="submit" size="block" disabled={!goalSchema.safeParse(goal).success}>
          Save goal
        </Button>
      </form>
    </NookFormSheet>
  )
}
