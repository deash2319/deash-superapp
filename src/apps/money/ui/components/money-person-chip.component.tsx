'use client'

import { CheckIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type MoneyPersonChipProps = {
  name: string
  avatar: ReactNode
  isOn: boolean
  onPress: () => void
}

/** Someone to tap on or off, as a pill with their avatar. */
export const MoneyPersonChip = ({ name, avatar, isOn, onPress }: MoneyPersonChipProps) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onPress}
    className={cn(
      'flex h-11 max-w-full items-center gap-2 rounded-full border pr-4 pl-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
      isOn ? 'border-primary bg-secondary font-semibold text-secondary-foreground' : 'bg-card',
    )}
  >
    {avatar}
    <span className="truncate">{name}</span>
    {isOn && <CheckIcon aria-hidden className="-mr-1 size-4 shrink-0" />}
  </button>
)
