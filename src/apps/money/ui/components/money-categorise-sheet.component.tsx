'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { formatMoney } from '../../domain/money-amount.entity'
import { merchantKey } from '../../domain/money-merchant-rule.entity'
import type { MoneyTransaction } from '../../domain/money-transaction.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'

type MoneyCategoriseSheetProps = { transaction: MoneyTransaction | null; onClose: () => void }

/** Files a charge that needs a category, and can file this merchant there from now on. */
export const MoneyCategoriseSheet = ({ transaction, onClose }: MoneyCategoriseSheetProps) => {
  const { data, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const [remember, setRemember] = useState(true)

  const pick = async (categoryId: string, name: string) => {
    if (!transaction) return
    const result = await once(() =>
      run(
        (app) => app.categoriseTransaction({ transactionId: transaction.id, categoryId, remember }),
        ({ alsoMoved }) =>
          alsoMoved > 0 ? `Filed under ${name}, with ${alsoMoved} more` : `Filed under ${name}`,
      ),
    )
    if (result?.ok) onClose()
  }

  return (
    <Sheet
      open={transaction !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title="Pick a category"
      description={
        transaction
          ? `${transaction.description}, ${formatMoney(transaction.amountCents, { exact: true })}`
          : undefined
      }
    >
      {transaction && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2">
            {data.mineCategories.map((category) => (
              <Button
                key={category.id}
                variant="secondary"
                disabled={isBusy}
                onClick={() => pick(category.id, category.name)}
              >
                {category.name}
              </Button>
            ))}
          </div>
          {merchantKey(transaction.description) !== '' && (
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="size-5 accent-(--primary)"
              />
              Always file charges from {transaction.description} here
            </label>
          )}
        </div>
      )}
    </Sheet>
  )
}
