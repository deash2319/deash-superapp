import type { Result } from '@/lib/result'
import {
  isMccRange,
  MCC_LISTS,
  MCC_NOTE_MAX,
  MCC_RANGES_MAX,
  type MccList,
  type MccRange,
  type MccRule,
} from '../domain/money-mcc.entity'
import { cleanNote } from '../domain/money-text.entity'
import type { MoneyError } from '../domain/money.constants'
import type { CardRepository } from './money-card.repository'
import type { Clock, NewId } from './money.ports'

export type MccRulesInput = {
  cardId: string
  list: MccList
  /** Read from what was typed with `parseMccRanges`. */
  ranges: MccRange[]
  note: string | null
}

type AddMccRulesDeps = { cards: CardRepository; viewerId: string; newId: NewId; now: Clock }

/**
 * Adds codes to one of your cards' whitelist or blacklist, each code or run as its own entry.
 * Codes already on that list are skipped, so pasting a list twice adds nothing. Gives back how
 * many entries were added.
 */
export const addMccRules =
  ({ cards, viewerId, newId, now }: AddMccRulesDeps) =>
  async (input: MccRulesInput): Promise<Result<number, MoneyError>> => {
    const note = cleanNote(input.note, MCC_NOTE_MAX)
    const isValid =
      MCC_LISTS.includes(input.list) &&
      input.ranges.length > 0 &&
      input.ranges.length <= MCC_RANGES_MAX &&
      input.ranges.every(isMccRange) &&
      note !== undefined
    if (!isValid) return { ok: false, error: 'invalid-input' }
    const card = await cards.findCard(input.cardId)
    if (!card) return { ok: false, error: 'not-found' }
    if (card.ownerId !== viewerId) return { ok: false, error: 'not-yours' }

    const onList = (await cards.listRules()).filter(
      (rule) => rule.cardId === card.id && rule.list === input.list,
    )
    const isThere = (range: MccRange, among: readonly MccRange[]) =>
      among.some((rule) => rule.from === range.from && rule.to === range.to)
    const fresh: MccRange[] = []
    for (const range of input.ranges) {
      if (!isThere(range, onList) && !isThere(range, fresh)) fresh.push(range)
    }
    const createdAt = now()
    const added: MccRule[] = fresh.map((range) => ({
      id: newId(),
      cardId: card.id,
      list: input.list,
      from: range.from,
      to: range.to,
      note,
      createdAt,
    }))
    if (added.length > 0) await cards.addRules(added)
    return { ok: true, value: added.length }
  }
