'use client'

import { ChevronRightIcon } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type MoneyOptionRowProps = {
  label: string
  /** What it is now, in a few words. */
  value: string
  /** The field that changes it. */
  children: ReactNode
}

/** Something that is rarely changed: a row that says what it is, and opens to its field. */
export const MoneyOptionRow = ({ label, value, children }: MoneyOptionRowProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const fieldId = useId()
  return (
    <div className="flex flex-col border-b last:border-b-0">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={fieldId}
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-12 items-center gap-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {label} <span className="ml-auto min-w-0 truncate type-caption">{value}</span>
        <ChevronRightIcon
          aria-hidden
          className={cn('size-4 shrink-0 text-muted-foreground', isOpen && 'rotate-90')}
        />
      </button>
      <div id={fieldId} hidden={!isOpen} className="pb-3">
        {children}
      </div>
    </div>
  )
}
