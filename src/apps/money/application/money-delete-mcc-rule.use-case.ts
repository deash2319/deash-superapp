import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { CardRepository } from './money-card.repository'

/** Takes a code or run off one of your cards' lists. */
export const deleteMccRule =
  ({ cards, viewerId }: { cards: CardRepository; viewerId: string }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const rule = await cards.findRule(id)
    if (!rule) return { ok: false, error: 'not-found' }
    const card = await cards.findCard(rule.cardId)
    if (!card) return { ok: false, error: 'not-found' }
    if (card.ownerId !== viewerId) return { ok: false, error: 'not-yours' }
    await cards.softDeleteRule(id)
    return { ok: true, value: null }
  }
