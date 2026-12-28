import type { Nutrition } from '../../domain/macros-nutrition.entity'
import type { MacroKey } from '../../domain/macros-summary.entity'

const MACROS: { key: MacroKey; label: string; token: string }[] = [
  { key: 'proteinG', label: 'Protein', token: 'protein' },
  { key: 'carbsG', label: 'Carbs', token: 'carbs' },
  { key: 'fatG', label: 'Fat', token: 'fat' },
]

const grams = (value: number) => Math.round(value).toLocaleString('en-SG')

type MacroBarsProps = { totals: Nutrition; targets: Nutrition }

/** Protein, carbs and fat against their targets, one bar each. */
export const MacrosMacroBars = ({ totals, targets }: MacroBarsProps) => (
  <ul className="flex flex-col gap-3 rounded-lg bg-card p-4 text-card-foreground">
    {MACROS.map(({ key, label, token }) => {
      const percent = targets[key] > 0 ? (totals[key] / targets[key]) * 100 : 0
      return (
        <li key={key} className="flex flex-col gap-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-medium">{label}</span>
            <span className="text-muted-foreground tabular-nums">
              {grams(totals[key])} / {grams(targets[key])} g
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={Math.round(targets[key])}
            aria-valuenow={Math.round(totals[key])}
            className="h-2 overflow-hidden rounded-full"
            style={{ background: `var(--macros-${token}-track)` }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-(--motion-fast)"
              style={{ width: `${Math.min(percent, 100)}%`, background: `var(--macros-${token})` }}
            />
          </div>
        </li>
      )
    })}
  </ul>
)
