import type { Result } from '@/lib/result'
import {
  CARD_CHECK_KINDS,
  isCheckPeriod,
  type CardCheck,
  type CardCheckKind,
} from '../domain/money-card-check.entity'
import type { MoneyError } from '../domain/money.constants'
import type { CardRepository } from './money-card.repository'
import type { Clock, NewId } from './money.ports'

export type CardCheckInput = { cardId: string; kind: CardCheckKind; period: string }

type TickDeps = { cards: CardRepository; viewerId: string; newId: NewId; now: Clock }

/**
 * Ticks a check off on any card in the household, yours or the other person's, so either of
 * you can keep track for both. A check already ticked stays as it was, and its tick comes back.
 */
export const tickCardCheck =
  ({ cards, viewerId, newId, now }: TickDeps) =>
  async (input: CardCheckInput): Promise<Result<CardCheck, MoneyError>> => {
    if (!CARD_CHECK_KINDS.includes(input.kind) || !isCheckPeriod(input.kind, input.period)) {
      return { ok: false, error: 'invalid-input' }
    }
    if (!(await cards.findCard(input.cardId))) return { ok: false, error: 'not-found' }
    const check: CardCheck = {
      id: newId(),
      cardId: input.cardId,
      kind: input.kind,
      period: input.period,
      doneBy: viewerId,
      doneAt: now(),
    }
    if (await cards.addCheck(check)) return { ok: true, value: check }
    const already = await cards.findCheckFor(input.cardId, input.kind, input.period)
    // Ticked and then undone again by someone else in between: say so rather than guess.
    return already ? { ok: true, value: already } : { ok: false, error: 'save-failed' }
  }
