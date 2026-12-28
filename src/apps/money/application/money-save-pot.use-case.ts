import type { Result } from '@/lib/result'
import { isDayKey } from '../domain/money-month.entity'
import type { Pot } from '../domain/money-pot.entity'
import { cleanText } from '../domain/money-text.entity'
import { MAX_NAME_LENGTH, type MoneyError } from '../domain/money.constants'
import type { PotRepository } from './money-pot.repository'
import type { Clock, NewId } from './money.ports'

export type PotDraft = {
  id: string | null
  name: string
  targetCents: number
  targetOn: string | null
}

/** Adds or changes a shared savings pot. */
export const savePot =
  ({ pots, newId, now }: { pots: PotRepository; newId: NewId; now: Clock }) =>
  async (draft: PotDraft): Promise<Result<Pot, MoneyError>> => {
    const name = cleanText(draft.name, MAX_NAME_LENGTH)
    const isValid =
      name !== null &&
      Number.isInteger(draft.targetCents) &&
      draft.targetCents > 0 &&
      (draft.targetOn === null || isDayKey(draft.targetOn))
    if (!isValid) return { ok: false, error: 'invalid-input' }

    const all = await pots.listPots()
    const existing = draft.id ? await pots.findPot(draft.id) : null
    if (draft.id && !existing) return { ok: false, error: 'not-found' }
    const clash = all.some(
      (pot) => pot.id !== draft.id && pot.name.toLowerCase() === name.toLowerCase(),
    )
    if (clash) return { ok: false, error: 'invalid-input' }

    const pot: Pot = {
      id: existing?.id ?? newId(),
      createdAt: existing?.createdAt ?? now(),
      name,
      targetCents: draft.targetCents,
      targetOn: draft.targetOn,
    }
    await pots.savePot(pot)
    return { ok: true, value: pot }
  }
