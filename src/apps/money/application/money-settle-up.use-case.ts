import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import type { Settlement } from '../domain/money-shared-expense.entity'
import { cleanNote } from '../domain/money-text.entity'
import { NOTE_MAX_LENGTH, type MoneyError } from '../domain/money.constants'
import type { BalanceSeen, SettlementRepository } from './money-settlement.repository'
import type { Clock, MoneyPeople } from './money.ports'

export type SettleUpInput = BalanceSeen & {
  /** Made by the form, so a payment sent twice counts once. */
  id: string
  /** Zero only settles bills that cancel out. */
  amountCents: number
  /** `YYYY-MM-DD`. */
  settledOn: string
  note: string | null
}

type SettleUpDeps = { people: MoneyPeople; settlements: SettlementRepository; now: Clock }

/**
 * Records that whoever owes paid the other back, in the direction the balance points. The whole
 * balance settles every bill that was on the screen; a part of it settles none. Refused when
 * something changed since the screen was read, as the person would be settling something else
 * than they saw. It moves no money: you pay in your bank app first, then record it here.
 */
export const settleUp =
  ({ people, settlements, now }: SettleUpDeps) =>
  async (input: SettleUpInput): Promise<Result<Settlement, MoneyError>> => {
    const { id, amountCents, settledOn, balanceCents, settles } = input
    const { me, partner } = people
    if (!partner) return { ok: false, error: 'nothing-to-settle' }
    if (balanceCents === 0 && settles.length === 0) {
      return { ok: false, error: 'nothing-to-settle' }
    }
    const owed = Math.abs(balanceCents)
    const note = cleanNote(input.note, NOTE_MAX_LENGTH)
    const isValid =
      Number.isSafeInteger(amountCents) &&
      Number.isSafeInteger(balanceCents) &&
      (settles.length > 0 ? amountCents === owed : amountCents > 0 && amountCents <= owed) &&
      isDayKey(settledOn) &&
      note !== undefined
    if (!isValid) return { ok: false, error: 'invalid-input' }

    const isMineToPay = balanceCents < 0
    const settlement: Settlement = {
      id,
      fromId: isMineToPay ? me.id : partner.id,
      toId: isMineToPay ? partner.id : me.id,
      amountCents,
      settledOn,
      note,
      createdAt: now(),
    }
    const outcome = await settlements.settleUp(settlement, { balanceCents, settles })
    return outcome === 'saved' ? { ok: true, value: settlement } : { ok: false, error: outcome }
  }
