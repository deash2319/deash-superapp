import { describe, expect, it } from 'vitest'
import { potProgress, type Pot, type PotContribution } from './money-pot.entity'

const wedding: Pot = {
  id: 'wedding',
  name: 'Wedding',
  targetCents: 2_000_000,
  targetOn: '2027-11-27',
  createdAt: new Date(2026, 0, 1),
}

const added = (memberId: string, amountCents: number, potId = 'wedding'): PotContribution => ({
  id: `${memberId}-${amountCents}`,
  potId,
  memberId,
  amountCents,
  addedOn: '2026-11-01',
  note: null,
  createdAt: new Date(2026, 10, 1),
})

const today = new Date(2026, 11, 12)

describe('potProgress', () => {
  it('matches the design: $6,200 of $20,000 is 31%', () => {
    const progress = potProgress(
      wedding,
      [added('me', 400_000), added('partner', 250_000), added('me', -30_000)],
      today,
    )

    expect(progress.savedCents).toBe(620_000)
    expect(progress.percent).toBe(31)
    expect(progress.remainingCents).toBe(1_380_000)
    expect(progress.savedBy.get('me')).toBe(370_000)
    expect(progress.savedBy.get('partner')).toBe(250_000)
  })

  it('spreads what is left over the months to the date, this month included', () => {
    // December 2026 to November 2027 is 12 months.
    expect(potProgress(wedding, [added('me', 620_000)], today).monthlyNeededCents).toBe(115_000)
  })

  it('ignores other pots, caps at 100% and has no monthly figure without a date', () => {
    const progress = potProgress(
      { ...wedding, targetOn: null, targetCents: 1000 },
      [added('me', 5000), added('me', 9999, 'travel')],
      today,
    )
    expect(progress.percent).toBe(100)
    expect(progress.remainingCents).toBe(0)
    expect(progress.monthlyNeededCents).toBeNull()
  })
})
