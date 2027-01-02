'use client'

import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { FeedbackEntry } from '@/lib/feedback/feedback-entry'
import { PushEntry } from '@/lib/push/push-entry'
import type { FeedbackScreen } from '@/lib/feedback/feedback-screen'
import { Button } from '@/lib/ui/button'
import { ListRow } from '@/lib/ui/list-row'
import { toast } from '@/lib/ui/toast'
import { formatMoney } from '../../domain/money-amount.entity'
import { sendTestCardReminderAction } from '../../server/money-cards.actions'
import { groupCategories, type MoneyCategory } from '../../domain/money-category.entity'
import { formatPercent, percentFor } from '../../domain/money-split.entity'
import { MoneyCategoryChip } from '../components/money-category-chip.component'
import { MoneyCategoryIcon } from '../components/money-category-icon.component'
import {
  MoneyCategorySheet,
  type CategorySheetTarget,
} from '../components/money-category-sheet.component'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'

/** Money's screens, so a feedback note can say which one it is about. */
export const MONEY_FEEDBACK_SCREENS: readonly FeedbackScreen[] = [
  { path: '/money', label: 'Mine' },
  { path: MONEY_PATHS.record, label: 'Record' },
  { path: MONEY_PATHS.settle, label: 'Record: settle up' },
  { path: MONEY_PATHS.friends, label: 'Record: friends' },
  { path: MONEY_PATHS.groups, label: 'Record: friend groups' },
  { path: MONEY_PATHS.scan, label: 'Scan' },
  { path: '/money/cards', label: 'Cards' },
  { path: '/money/settings/splits', label: 'Splits' },
  { path: '/money/settings/colours', label: 'Colours' },
]

type CategoryGroupProps = {
  title: string
  caption: string
  categories: readonly MoneyCategory[]
  onOpen: (target: CategorySheetTarget) => void
  scope: 'mine' | 'us'
}

const budgetLine = ({ monthlyBudgetCents }: MoneyCategory) =>
  monthlyBudgetCents === null ? 'No budget' : `${formatMoney(monthlyBudgetCents)} a month`

/** What a category's row says: in Us its usual split too. */
export const useCategoryLine = () => {
  const { me, partner } = useMoneyNames()
  return (category: MoneyCategory) => {
    if (category.ownerId !== null || !partner) return budgetLine(category)
    const mine = formatPercent(percentFor(category.split, me.id))
    const theirs = formatPercent(percentFor(category.split, partner.id))
    return `You ${mine}, ${partner.name} ${theirs} · ${budgetLine(category)}`
  }
}

const CategoryGroup = ({ title, caption, categories, onOpen, scope }: CategoryGroupProps) => {
  const lineOf = useCategoryLine()
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <h2 className="type-heading">{title}</h2>
        <Button variant="ghost" onClick={() => onOpen({ category: null, scope })}>
          <PlusIcon aria-hidden />
          Add
        </Button>
      </div>
      <p className="type-caption">{caption}</p>
      <ul className="-mx-4 flex flex-col">
        {groupCategories(categories).map(({ big, small }) => (
          <li key={big.id}>
            <ListRow
              asChild
              title={big.name}
              subtitle={lineOf(big)}
              leading={scope === 'us' && <MoneyCategoryIcon category={big} />}
            >
              <button type="button" onClick={() => onOpen({ category: big })} />
            </ListRow>
            {scope === 'us' && (
              <div className="flex flex-wrap gap-2 px-4 pb-3 pl-17">
                {small.map((category) => (
                  <MoneyCategoryChip
                    key={category.id}
                    icon={category.icon}
                    onClick={() => onOpen({ category })}
                  >
                    {category.name}
                  </MoneyCategoryChip>
                ))}
                <MoneyCategoryChip
                  aria-label={`Add a small category in ${big.name}`}
                  className="border-dashed"
                  onClick={() => onOpen({ category: null, scope, parentId: big.id })}
                >
                  <PlusIcon aria-hidden className="size-4" />
                </MoneyCategoryChip>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

type SettingsLinkProps = { href: string; title: string; subtitle: string }

/** A row that opens a settings page of its own. */
const SettingsLink = ({ href, title, subtitle }: SettingsLinkProps) => (
  <ListRow
    asChild
    title={title}
    subtitle={subtitle}
    trailing={<ChevronRightIcon aria-hidden className="size-4 text-muted-foreground" />}
  >
    <Link href={href} />
  </ListRow>
)

/**
 * Categories and budgets for Mine and Us, the merchants you have taught it, and, on sample data
 * only, a way to reload or clear it.
 */
export const MoneySettingsScreen = () => {
  const { data, isSample, restart } = useMoneyStore()
  const { partner } = useMoneyNames()
  const [target, setTarget] = useState<CategorySheetTarget>(null)
  const categoryName = (id: string) =>
    data.mineCategories.find((category) => category.id === id)?.name ?? 'a deleted category'

  const startEmpty = () => {
    if (!window.confirm('Clear the test data and start with nothing spent?')) return
    restart('empty')
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="type-title">Settings</h1>

      <CategoryGroup
        title="Mine"
        caption="Only you see these. Add a budget to get a nudge when you go past it."
        categories={data.mineCategories}
        onOpen={setTarget}
        scope="mine"
      />
      <CategoryGroup
        title="Us"
        caption="You both see and use these. A bill in a small one counts toward its big one, which has the budget and the usual split."
        categories={data.usCategories}
        onOpen={setTarget}
        scope="us"
      />

      <div className="-mx-4 flex flex-col">
        {partner && (
          <SettingsLink
            href="/money/settings/splits"
            title="Splits"
            subtitle="The stops on the slider"
          />
        )}
        <SettingsLink
          href="/money/settings/colours"
          title="Colours"
          subtitle="Your own, for each part of Money"
        />
      </div>

      <section aria-label="Merchants you sorted" className="flex flex-col gap-1">
        <h2 className="type-heading">Merchants you sorted</h2>
        <p className="type-caption">
          Charges from these go straight to their category, including from statements.
        </p>
        {data.rules.length === 0 ? (
          <p className="text-sm">
            None yet. When you sort a charge, you can have that merchant filed there from then on.
          </p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {data.rules.map((rule) => (
              <li key={rule.id}>
                {rule.match} → {categoryName(rule.categoryId)}
              </li>
            ))}
          </ul>
        )}
      </section>

      {isSample && (
        <section className="flex flex-col gap-2 rounded-lg border border-dashed p-4">
          <h2 className="type-heading">Test data</h2>
          <p className="type-caption">
            Money runs on sample data in this browser for now. Nothing is saved to the database, and
            a reload starts the sample again.
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              restart('sample')
              toast('Sample data loaded')
            }}
          >
            Reload sample data
          </Button>
          <Button variant="ghost" className="text-destructive" onClick={startEmpty}>
            Start empty
          </Button>
        </section>
      )}

      <PushEntry
        appSlug="money"
        description="Card checks on this phone at 9 AM, your time: a bill to check, an annual fee to ask about, a card about to expire. Both of you get them, and a check either of you ticks off stops them."
        onSendTest={sendTestCardReminderAction}
      />

      <FeedbackEntry appSlug="money" screens={MONEY_FEEDBACK_SCREENS} />

      <MoneyCategorySheet target={target} onClose={() => setTarget(null)} />
    </div>
  )
}
