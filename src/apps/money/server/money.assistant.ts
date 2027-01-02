import 'server-only'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { MoneyOverview } from '../application/money-get-overview.use-case'
import type { MoneyPeople } from '../application/money.ports'
import { formatMoney } from '../domain/money-amount.entity'
import { fromLocalDateTime, monthOf, shiftMonth } from '../domain/money-month.entity'
import type { CategoryBar } from '../domain/money-summary.entity'
import { getSignedInMoney } from './money.queries'

/** Newest Mine charges and Us bills listed, and settlements, so a read stays small. */
export const RECENT_ROWS = 20
export const RECENT_SETTLEMENTS = 5

const money = (cents: number) => formatMoney(cents, { exact: true })

/** The asker's day and month as their phone shows them; the server runs in another zone. */
export const askerToday = ({ now, timeZone }: Pick<AssistantContext, 'now' | 'timeZone'>) => {
  const today = fromLocalDateTime(wallClockIn(timeZone, now))
  if (!today) throw new Error('money: ask read failed: bad time zone')
  return { today, month: monthOf(today) }
}

/**
 * Money's overview for a month, read as the person asking. The client acts as that person,
 * never the service role, so RLS returns only their own Mine (ADR-0008). Read only: unlike the
 * app's first load, it never adds starter categories.
 */
const loadMonth = async (month: string, today: Date) => {
  const app = await getSignedInMoney()
  if (!app) throw new Error('money: ask read failed: signed out or no household')
  return app.getOverview({ month, today })
}

const bars = (list: readonly CategoryBar[]) =>
  list.map(({ name, spentCents, budgetCents }) => ({
    category: name,
    spent: money(spentCents),
    budget: budgetCents === null ? null : money(budgetCents),
  }))

/**
 * The asker's own Mine for a month: total, income, categories, tips and the newest charges.
 * Only rows the asker owns are ever listed, even if a repository returned more (ADR-0008).
 */
export const summariseMine = (overview: MoneyOverview) => {
  const me = overview.people.me.id
  const names = new Map(overview.mineCategories.map((category) => [category.id, category.name]))
  const own = overview.mine.transactions.filter((row) => row.ownerId === me)
  return {
    month: overview.month,
    whose: `${overview.people.me.name}'s own spending (the person asking); private to them`,
    totalSpent: money(overview.mine.totalCents),
    income: money(overview.mine.incomeCents),
    byCategory: bars(overview.mine.bars),
    chargesNeedingACategory: overview.mine.needsCategoryCount,
    tips: overview.insights.map((insight) => insight.text),
    recentCharges: own.slice(0, RECENT_ROWS).map((row) => ({
      date: row.spentOn,
      description: row.description,
      amount: money(row.amountCents),
      kind: row.kind,
      category: row.categoryId === null ? null : (names.get(row.categoryId) ?? null),
    })),
  }
}

/** The asker's Mine this month and last month, side by side. */
export const summariseMineMonths = (thisMonth: MoneyOverview, lastMonth: MoneyOverview) => ({
  thisMonth: summariseMine(thisMonth),
  lastMonth: (({ month, totalSpent, income, byCategory }) => ({
    month,
    totalSpent,
    income,
    byCategory,
  }))(summariseMine(lastMonth)),
})

const nameOf = (people: MoneyPeople, id: string) =>
  id === people.me.id
    ? `${people.me.name} (the person asking)`
    : id === people.partner?.id
      ? people.partner.name
      : 'someone else'

/** Who owes whom across every month, in words the AI can repeat. */
export const balanceText = (people: MoneyPeople, balanceCents: number) => {
  const other = people.partner?.name ?? 'the other person'
  if (balanceCents === 0) return 'All square: nobody owes anything.'
  return balanceCents > 0
    ? `${other} owes ${people.me.name} (the person asking) ${money(balanceCents)}.`
    : `${people.me.name} (the person asking) owes ${other} ${money(-balanceCents)}.`
}

/**
 * Us, the shared side: this month's bills and who paid, who owes whom overall, recent
 * settlements and the shared pots. Nothing from either person's Mine.
 */
export const summariseUs = (overview: MoneyOverview) => {
  const { people, us } = overview
  return {
    month: overview.month,
    whose: 'shared by both of you',
    sharedBillsThisMonth: {
      total: money(us.totalCents),
      paidByAsker: money(us.mePaidCents),
      paidByOtherPerson: money(us.partnerPaidCents),
      askersShare: money(us.myShareCents),
      evenSplit: us.isEvenSplit,
      byCategory: bars(us.bars),
      recentBills: us.expenses.slice(0, RECENT_ROWS).map((expense) => ({
        date: expense.spentOn,
        description: expense.description,
        amount: money(expense.amountCents),
        paidBy: nameOf(people, expense.paidBy),
        otherOwes: money(expense.otherOwesCents),
      })),
    },
    whoOwesWhom: balanceText(people, overview.balanceCents),
    recentSettlements: overview.paidBack.slice(0, RECENT_SETTLEMENTS).map(({ settlement }) => ({
      date: settlement.settledOn,
      from: nameOf(people, settlement.fromId),
      to: nameOf(people, settlement.toId),
      amount: money(settlement.amountCents),
    })),
    pots: overview.pots.map(({ pot, progress }) => ({
      name: pot.name,
      target: money(pot.targetCents),
      targetDate: pot.targetOn,
      saved: money(progress.savedCents),
      remaining: money(progress.remainingCents),
      percent: progress.percent,
      neededEachMonth:
        progress.monthlyNeededCents === null ? null : money(progress.monthlyNeededCents),
      savedBy: [...progress.savedBy].map(([memberId, cents]) => ({
        person: nameOf(people, memberId),
        amount: money(cents),
      })),
    })),
  }
}

type AppNames = { slug: string; name: string }

/**
 * What the Our Hub assistant may read from Money (ADR-0013): the asker's own Mine, and Us. The
 * other person's Mine is never read: both reads run as the asker, and Mine rows are private to
 * their owner (ADR-0008).
 */
export const createMoneyAssistantSource = ({ slug, name }: AppNames): AssistantSource => ({
  slug,
  name,
  reads: [
    {
      id: 'money.mine',
      label: `${name}: my spending`,
      description:
        "The person asking's own private spending (Mine) this month and last month: total " +
        'spent, income, spending by category against budgets, tips such as over budget, and ' +
        "this month's newest charges. Only ever the asker's own; the other person's private " +
        'spending is never available.',
      run: async (context) => {
        const { today, month } = askerToday(context)
        const [thisMonth, lastMonth] = await Promise.all([
          loadMonth(month, today),
          loadMonth(shiftMonth(month, -1), today),
        ])
        return summariseMineMonths(thisMonth, lastMonth)
      },
    },
    {
      id: 'money.us',
      label: `${name}: shared`,
      description:
        "The household's shared money (Us) this month: shared bills, who paid and each " +
        "person's share, who owes whom overall, recent settle-ups, and shared savings pots " +
        'such as the wedding with their progress.',
      run: async (context) => {
        const { today, month } = askerToday(context)
        return summariseUs(await loadMonth(month, today))
      },
    },
  ],
  suggestions: ['How much have I spent this month?', 'Who owes whom right now?'],
})
