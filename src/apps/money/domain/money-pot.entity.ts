import { monthOf, monthOfDay, monthsBetween } from './money-month.entity'

/** A shared savings goal, such as the wedding. */
export type Pot = {
  id: string
  name: string
  targetCents: number
  /** `YYYY-MM-DD`, or null for a goal with no date. */
  targetOn: string | null
  createdAt: Date
}

/** Money one of you put into a pot; a negative amount took money out. */
export type PotContribution = {
  id: string
  potId: string
  memberId: string
  amountCents: number
  /** `YYYY-MM-DD`. */
  addedOn: string
  note: string | null
  createdAt: Date
}

export type PotProgress = {
  savedCents: number
  remainingCents: number
  percent: number
  /** What you'd need to add each month from now to reach it on time; null without a date. */
  monthlyNeededCents: number | null
  savedBy: ReadonlyMap<string, number>
}

export const potProgress = (
  pot: Pot,
  contributions: readonly PotContribution[],
  today: Date,
): PotProgress => {
  const own = contributions.filter((contribution) => contribution.potId === pot.id)
  const savedCents = own.reduce((total, contribution) => total + contribution.amountCents, 0)
  const remainingCents = Math.max(0, pot.targetCents - savedCents)
  const savedBy = new Map<string, number>()
  for (const contribution of own) {
    savedBy.set(
      contribution.memberId,
      (savedBy.get(contribution.memberId) ?? 0) + contribution.amountCents,
    )
  }
  const monthsLeft =
    pot.targetOn === null ? null : monthsBetween(monthOf(today), monthOfDay(pot.targetOn)) + 1
  return {
    savedCents,
    remainingCents,
    percent:
      pot.targetCents <= 0
        ? 0
        : Math.min(100, Math.max(0, Math.floor((savedCents / pot.targetCents) * 100))),
    monthlyNeededCents: monthsLeft === null ? null : Math.ceil(remainingCents / monthsLeft),
    savedBy,
  }
}
