'use client'

import { supabaseEnv } from '@/lib/supabase/env'
import type { DateKey } from '../../domain/macros-day.entity'
import { MacrosLogSheet } from './macros-log-sheet.component'
import { MacrosStore } from './macros-store.component'

type MacrosAddFoodProps = { day: DateKey; onClose: () => void }

/**
 * Macros' own form to log food on a day, by photo, in words or by hand, for another page to show:
 * Health borrows it on a laptop (ADR-0028). It loads and saves by itself and closes when done.
 */
export const MacrosAddFood = ({ day, onClose }: MacrosAddFoodProps) => (
  <MacrosStore start={supabaseEnv() ? 'database' : 'sample'}>
    <MacrosLogSheet open onOpenChange={(isOpen) => !isOpen && onClose()} dateKey={day} />
  </MacrosStore>
)
