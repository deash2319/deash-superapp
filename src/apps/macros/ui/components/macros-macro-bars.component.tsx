import { Card } from '@/lib/ui/card'
import { ProgressBar } from '@/lib/ui/progress-bar'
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
  <Card as="ul" className="flex flex-col gap-3 p-4">
    {MACROS.map(({ key, label, token }) => {
      return (
        <li key={key} className="flex flex-col gap-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-medium">{label}</span>
            <span className="text-muted-foreground tabular-nums">
              {grams(totals[key])} / {grams(targets[key])} g
            </span>
          </div>
          <ProgressBar
            label={label}
            value={totals[key]}
            max={targets[key]}
            style={{ background: `var(--macros-${token}-track)` }}
            barClassName="transition-[width] duration-(--motion-fast)"
            barStyle={{ background: `var(--macros-${token})` }}
          />
        </li>
      )
    })}
  </Card>
)
