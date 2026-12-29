import { cn } from '@/lib/utils'
import { Card } from './card'

type StatTileProps = {
  label: string
  value: string
  className?: string
  /** For a bigger or bolder number than the usual. */
  valueClassName?: string
}

/** One number and what it counts, for a row of them inside a `<dl>`. */
export const StatTile = ({ label, value, className, valueClassName }: StatTileProps) => (
  <Card className={cn('flex flex-col p-3', className)}>
    <dt className="type-caption">{label}</dt>
    <dd className={cn('font-semibold', valueClassName)}>{value}</dd>
  </Card>
)
