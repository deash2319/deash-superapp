import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { amount, underOrOver } from '../../domain/health-words.entity'

type HealthBigNumberProps = {
  kcal: number
  /** After "kcal under target", such as "so far". */
  when: string
  detail: string
  isSmall?: boolean
  children?: ReactNode
}

/** How far under or over target in total: the number the pages are about. */
export const HealthBigNumber = ({
  kcal,
  when,
  detail,
  isSmall = false,
  children,
}: HealthBigNumberProps) => (
  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
    <p className="contents">
      <b
        className={cn(
          'leading-[0.88] font-extralight tracking-[-0.05em] tabular-nums',
          isSmall ? 'text-7xl' : 'text-[6.5rem]',
        )}
      >
        {amount(kcal)}
      </b>
      <span className="text-base leading-snug">
        <strong className="font-semibold">
          kcal {underOrOver(kcal)} target {when}
        </strong>
        <br />
        <span className="text-muted-foreground">{detail}</span>
      </span>
    </p>
    {children}
  </div>
)
