import { TagIcon } from 'lucide-react'
import type { MoneyCategory } from '../../domain/money-category.entity'
import { cn } from '@/lib/utils'

type MoneyCategoryIconProps = {
  /** Null for a bill that still needs sorting. */
  category: Pick<MoneyCategory, 'name' | 'icon'> | null
  className?: string
}

/** A category's emoji on a tile, the first letter of one without, or a tag for no category. */
export const MoneyCategoryIcon = ({ category, className }: MoneyCategoryIconProps) => (
  <span
    aria-hidden
    className={cn(
      'flex size-10 shrink-0 items-center justify-center rounded-lg text-xl',
      category ? 'bg-secondary text-secondary-foreground' : 'border border-dashed border-input',
      className,
    )}
  >
    {category ? (
      (category.icon ?? category.name.charAt(0).toUpperCase())
    ) : (
      <TagIcon className="size-4 text-muted-foreground" />
    )}
  </span>
)
