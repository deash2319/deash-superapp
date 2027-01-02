import { categoriesFor, type MoneyCategory } from '../domain/money-category.entity'
import { friendsOverview, type FriendsOverview } from '../domain/money-friend.entity'
import { mineInsights, type MoneyInsight } from '../domain/money-insight.entity'
import type { MerchantRule } from '../domain/money-merchant-rule.entity'
import {
  potProgress,
  type Pot,
  type PotContribution,
  type PotProgress,
} from '../domain/money-pot.entity'
import type { SplitPreset } from '../domain/money-split-preset.entity'
import { mineMonth, usMonth } from '../domain/money-summary.entity'
import { paidBack, usReview, type PaidBack, type UsReview } from '../domain/money-us-review.entity'
import { MAX_PAID_BACK } from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { FriendBillRepository, FriendRepository } from './money-friend.repository'
import type { MerchantRuleRepository } from './money-merchant-rule.repository'
import type { PotRepository } from './money-pot.repository'
import type { SettlementRepository } from './money-settlement.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'
import type { SplitPresetRepository } from './money-split-preset.repository'
import type { TransactionRepository } from './money-transaction.repository'
import type { MoneyPeople } from './money.ports'

/** Everything the three screens show for one month. */
export type MoneyOverview = {
  people: MoneyPeople
  month: string
  mineCategories: MoneyCategory[]
  usCategories: MoneyCategory[]
  mine: ReturnType<typeof mineMonth>
  insights: MoneyInsight[]
  us: ReturnType<typeof usMonth>
  /** Positive: the other person owes you. Covers every month, not only this one. */
  balanceCents: number
  /** Every bill that is not settled, grouped by how it was split. */
  review: UsReview
  /** The latest payments between the two of you, newest first, each with the bills it settled. */
  paidBack: PaidBack[]
  /** Each pot with what was put in and taken out, newest first. */
  pots: { pot: Pot; progress: PotProgress; contributions: PotContribution[] }[]
  /** What friends and the two of you owe each other, every month. Never part of `balanceCents`. */
  friends: FriendsOverview
  rules: MerchantRule[]
  /** Where the split slider stops, for both of you. */
  splitPresets: SplitPreset[]
}

type GetOverviewDeps = {
  people: MoneyPeople
  categories: CategoryRepository
  transactions: TransactionRepository
  rules: MerchantRuleRepository
  expenses: SharedExpenseRepository
  settlements: SettlementRepository
  pots: PotRepository
  friends: FriendRepository
  friendBills: FriendBillRepository
  presets: SplitPresetRepository
}

/** Reads Mine, Us and the pots for a month, as the signed-in person sees them. */
export const getOverview =
  (deps: GetOverviewDeps) =>
  async ({ month, today }: { month: string; today: Date }): Promise<MoneyOverview> => {
    const [
      categories,
      transactions,
      rules,
      expenses,
      settlements,
      pots,
      contributions,
      splitPresets,
      friends,
      groups,
      bills,
      payments,
    ] = await Promise.all([
      deps.categories.listVisible(),
      deps.transactions.listOwn(),
      deps.rules.listOwn(),
      deps.expenses.list(),
      deps.settlements.list(),
      deps.pots.listPots(),
      deps.pots.listContributions(),
      deps.presets.list(),
      deps.friends.listFriends(),
      deps.friends.listGroups(),
      deps.friendBills.list(),
      deps.friends.listPayments(),
    ])
    const me = deps.people.me.id
    const us = usMonth({ me, month, expenses, categories })
    const review = usReview(me, expenses, settlements)
    return {
      people: deps.people,
      month,
      mineCategories: categoriesFor(categories, { ownerId: me }),
      usCategories: categoriesFor(categories, 'us'),
      mine: mineMonth({ me, month, transactions, categories, usShareCents: us.myShareCents }),
      insights: mineInsights({ me, month, today, transactions, categories }),
      us,
      balanceCents: review.netCents,
      review,
      paidBack: paidBack(expenses, settlements).slice(0, MAX_PAID_BACK),
      pots: [...pots]
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((pot) => ({
          pot,
          progress: potProgress(pot, contributions, today),
          contributions: contributions
            .filter(({ potId }) => potId === pot.id)
            .sort(
              (a, b) =>
                b.addedOn.localeCompare(a.addedOn) || b.createdAt.getTime() - a.createdAt.getTime(),
            ),
        })),
      friends: friendsOverview(
        { friends, groups, bills, payments },
        { meId: me, partnerId: deps.people.partner?.id ?? null },
      ),
      rules,
      splitPresets,
    }
  }
