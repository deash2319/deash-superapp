import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import type { PotContribution } from '../domain/money-pot.entity'
import { cleanNote } from '../domain/money-text.entity'
import { NOTE_MAX_LENGTH, type MoneyError } from '../domain/money.constants'
import type { PotRepository } from './money-pot.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

export type PotMoveInput = {
  potId: string
  /** Positive puts money in; negative takes it out. */
  amountCents: number
  addedOn: string
  note: string | null
}

type AddToPotDeps = { people: MoneyPeople; pots: PotRepository; newId: NewId; now: Clock }

/** Records money you put into a pot, or took out of it. */
export const addToPot =
  ({ people, pots, newId, now }: AddToPotDeps) =>
  async (input: PotMoveInput): Promise<Result<PotContribution, MoneyError>> => {
    const note = cleanNote(input.note, NOTE_MAX_LENGTH)
    if (
      !Number.isInteger(input.amountCents) ||
      input.amountCents === 0 ||
      !isDayKey(input.addedOn) ||
      note === undefined
    ) {
      return { ok: false, error: 'invalid-input' }
    }
    if (!(await pots.findPot(input.potId))) return { ok: false, error: 'not-found' }

    const contribution: PotContribution = {
      id: newId(),
      potId: input.potId,
      memberId: people.me.id,
      amountCents: input.amountCents,
      addedOn: input.addedOn,
      note,
      createdAt: now(),
    }
    await pots.saveContribution(contribution)
    return { ok: true, value: contribution }
  }
