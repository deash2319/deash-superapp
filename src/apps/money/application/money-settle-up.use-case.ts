import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import { balanceFor, type Settlement } from '../domain/money-shared-expense.entity'
import { cleanNote } from '../domain/money-text.entity'
import { NOTE_MAX_LENGTH, type MoneyError } from '../domain/money.constants'
import type { SettlementRepository } from './money-settlement.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

export type SettleUpInput = {
  /** Leave null to settle the whole balance. */
  amountCents: number | null
  settledOn: string
  note: string | null
}

type SettleUpDeps = {
  people: MoneyPeople
  expenses: SharedExpenseRepository
  settlements: SettlementRepository
  newId: NewId
  now: Clock
}

/**
 * Records that whoever owes paid the other back, in the direction the balance points.
 * It moves no money: you pay in your bank app first, then record it here.
 */
export const settleUp =
  ({ people, expenses, settlements, newId, now }: SettleUpDeps) =>
  async (input: SettleUpInput): Promise<Result<Settlement, MoneyError>> => {
    const partner = people.partner
    if (!partner) return { ok: false, error: 'nothing-to-settle' }
    const balance = balanceFor(people.me.id, await expenses.list(), await settlements.list())
    if (balance === 0) return { ok: false, error: 'nothing-to-settle' }

    const owed = Math.abs(balance)
    const amountCents = input.amountCents ?? owed
    const note = cleanNote(input.note, NOTE_MAX_LENGTH)
    const isValid =
      Number.isInteger(amountCents) &&
      amountCents > 0 &&
      amountCents <= owed &&
      isDayKey(input.settledOn) &&
      note !== undefined
    if (!isValid) return { ok: false, error: 'invalid-input' }

    const settlement: Settlement = {
      id: newId(),
      fromId: balance > 0 ? partner.id : people.me.id,
      toId: balance > 0 ? people.me.id : partner.id,
      amountCents,
      settledOn: input.settledOn,
      note,
      createdAt: now(),
    }
    await settlements.save(settlement)
    return { ok: true, value: settlement }
  }
