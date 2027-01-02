import { groupCategories, type MoneyCategory } from '../../domain/money-category.entity'
import { MoneyCategoryChip } from './money-category-chip.component'

type MoneyCategoryPickerProps = {
  categories: readonly MoneyCategory[]
  /** Null for no category. */
  value: string | null
  /** What having none comes to. */
  noneLabel?: string
  onChange: (categoryId: string | null) => void
}

/**
 * Every category to tap: each big one with the small ones in it, then those without any. A bill
 * can be in a big one too, when no small one fits.
 */
export const MoneyCategoryPicker = ({
  categories,
  value,
  noneLabel = 'No category',
  onChange,
}: MoneyCategoryPickerProps) => {
  const groups = groupCategories(categories)
  const alone = groups.filter(({ small }) => small.length === 0).map(({ big }) => big)
  const chip = ({ id, name, icon }: MoneyCategory) => (
    <MoneyCategoryChip
      key={id}
      icon={icon}
      aria-pressed={id === value}
      onClick={() => onChange(id)}
    >
      {name}
    </MoneyCategoryChip>
  )
  return (
    <div className="flex flex-col gap-3">
      {groups
        .filter(({ small }) => small.length > 0)
        .map(({ big, small }) => (
          <div key={big.id} role="group" aria-label={big.name} className="flex flex-col gap-1.5">
            <span aria-hidden className="type-caption">
              {big.name}
            </span>
            <div className="flex flex-wrap gap-2">{[big, ...small].map(chip)}</div>
          </div>
        ))}
      <div role="group" aria-label="Others" className="flex flex-wrap gap-2 border-t pt-3">
        {alone.map(chip)}
        <MoneyCategoryChip aria-pressed={value === null} onClick={() => onChange(null)}>
          {noneLabel}
        </MoneyCategoryChip>
      </div>
    </div>
  )
}
