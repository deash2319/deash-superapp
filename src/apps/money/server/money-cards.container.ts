import { addMccRules } from '../application/money-add-mcc-rules.use-case'
import { createMemoryCardRepository } from '../application/money-card.memory-repository'
import type { CardRepository } from '../application/money-card.repository'
import { deleteCard } from '../application/money-delete-card.use-case'
import { deleteMccRule } from '../application/money-delete-mcc-rule.use-case'
import { getCards } from '../application/money-get-cards.use-case'
import { saveCard } from '../application/money-save-card.use-case'
import { tickCardCheck } from '../application/money-tick-card-check.use-case'
import { untickCardCheck } from '../application/money-untick-card-check.use-case'
import type { Clock, MoneyPeople, NewId } from '../application/money.ports'
import { createCardMocks } from '../infrastructure/money-card.mocks'
import { createSupabaseCardRepository } from '../infrastructure/money-card.supabase-repository'
import type { MoneyDb } from '../infrastructure/money-rows.supabase-repository'

export type { MccRulesInput } from '../application/money-add-mcc-rules.use-case'
export type { MoneyCards } from '../application/money-get-cards.use-case'
export type { CardDraft } from '../application/money-save-card.use-case'
export type { CardCheckInput } from '../application/money-tick-card-check.use-case'

/** The sample cards, for the screens' tests: ui/ reads infrastructure/ only through here. */
export { createCardMocks, MOCK_CARD_IDS } from '../infrastructure/money-card.mocks'

type CardsContainerOptions = { viewerId: string; newId?: NewId; now?: Clock }

/** Composition root for the Cards tab: its use cases on one card repository. */
export const createMoneyCardsContainer = (
  cards: CardRepository,
  { viewerId, newId = () => crypto.randomUUID(), now = () => new Date() }: CardsContainerOptions,
) => ({
  getCards: getCards({ cards, viewerId }),
  saveCard: saveCard({ cards, viewerId, newId, now }),
  deleteCard: deleteCard({ cards, viewerId }),
  addMccRules: addMccRules({ cards, viewerId, newId, now }),
  deleteMccRule: deleteMccRule({ cards, viewerId }),
  tickCardCheck: tickCardCheck({ cards, viewerId, newId, now }),
  untickCardCheck: untickCardCheck({ cards }),
})

export type MoneyCardsContainer = ReturnType<typeof createMoneyCardsContainer>

/**
 * The Cards tab on sample data held in the browser: one made-up card each, so nothing reaches
 * the database while the screens are reviewed. `empty` starts with no cards.
 */
export const createMockMoneyCardsContainer = (
  people: MoneyPeople,
  today: Date,
  start: 'sample' | 'empty' = 'sample',
) =>
  createMoneyCardsContainer(
    createMemoryCardRepository(start === 'sample' ? createCardMocks(people, today) : {}),
    { viewerId: people.me.id },
  )

/**
 * The same use cases on Supabase for one request. `client` must act as the signed-in person,
 * so RLS decides who may change what.
 */
export const createSupabaseMoneyCardsContainer = (db: MoneyDb) =>
  createMoneyCardsContainer(createSupabaseCardRepository(db), { viewerId: db.userId })

/** What the browser calls to reach the database: one server action per use case. */
export type MoneyCardsServerActions = MoneyCardsContainer
