import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { CardRepository } from './money-card.repository'

/** Removes one of your own cards. Its MCC lists and ticks go out of sight with it. */
export const deleteCard =
  ({ cards, viewerId }: { cards: CardRepository; viewerId: string }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const card = await cards.findCard(id)
    if (!card) return { ok: false, error: 'not-found' }
    if (card.ownerId !== viewerId) return { ok: false, error: 'not-yours' }
    await cards.softDeleteCard(id)
    return { ok: true, value: null }
  }
