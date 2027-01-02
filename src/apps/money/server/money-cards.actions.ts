'use server'

import { z } from 'zod'
import { getViewer } from '@/lib/auth/viewer'
import type { Result } from '@/lib/result'
import type { MccRulesInput } from '../application/money-add-mcc-rules.use-case'
import type { MoneyCards } from '../application/money-get-cards.use-case'
import type { CardDraft } from '../application/money-save-card.use-case'
import type { CardCheckInput } from '../application/money-tick-card-check.use-case'
import { CARD_CHECK_KINDS } from '../domain/money-card-check.entity'
import { CARD_REWARD_TYPES } from '../domain/money-card.entity'
import { MCC_LISTS, MCC_RANGES_MAX } from '../domain/money-mcc.entity'
import {
  accentChangesSchema,
  type AccentChanges,
  type Accents,
} from '../domain/money-accent.entity'
import type { MoneyError } from '../domain/money.constants'
import { createSupabaseMoneyPrefsRepository } from '../infrastructure/money-prefs.supabase-repository'
import { sendMoneyTestReminder } from './money-card-reminders'
import {
  createSupabaseMoneyCardsContainer,
  type MoneyCardsContainer,
} from './money-cards.container'

// Every action runs on the server as the person signed in on the phone. It checks the input's
// shape with zod (the browser can send anything) and runs one use case on Supabase for this
// request. The use case checks the rules, and RLS checks who may change each row.

const withCards = async <T>(
  run: (app: MoneyCardsContainer) => Promise<Result<T, MoneyError>>,
): Promise<Result<T, MoneyError>> => {
  const viewer = await getViewer()
  if (!viewer.ok) return { ok: false, error: 'signed-out' }
  const { client, householdId, userId } = viewer.value
  return run(createSupabaseMoneyCardsContainer({ client, householdId, userId }))
}

const parsed = async <S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  run: (app: MoneyCardsContainer, value: z.output<S>) => Promise<Result<T, MoneyError>>,
): Promise<Result<T, MoneyError>> => {
  const result = schema.safeParse(input)
  if (!result.success) return { ok: false, error: 'invalid-input' }
  return withCards((app) => run(app, result.data))
}

const id = z.string().min(1).max(100)
const text = z.string().max(3_000)
const small = z.number().int().min(0).max(10_000)

const cardDraftSchema = z.object({
  id: id.nullable(),
  name: text,
  issuer: text.nullable(),
  lastFour: text.nullable(),
  rewardType: z.enum(CARD_REWARD_TYPES),
  expiryMonth: small.nullable(),
  expiryYear: small.nullable(),
  feeCheckMonth: small.nullable(),
  feeCheckDay: small.nullable(),
  billCheckDay: small.nullable(),
  termsUrl: text.nullable(),
  termsNotes: text.nullable(),
  termsCheckedOn: text.nullable(),
  notes: text.nullable(),
}) satisfies z.ZodType<CardDraft>

const mccRulesSchema = z.object({
  cardId: id,
  list: z.enum(MCC_LISTS),
  ranges: z.array(z.object({ from: small, to: small })).max(MCC_RANGES_MAX),
  note: text.nullable(),
}) satisfies z.ZodType<MccRulesInput>

const checkSchema = z.object({
  cardId: id,
  kind: z.enum(CARD_CHECK_KINDS),
  period: z.string().max(7),
}) satisfies z.ZodType<CardCheckInput>

/**
 * Both people's cards with their lists and ticks. A failure throws rather than returning a
 * Result, because there is nothing to show without it: the tab offers to try again.
 */
export const getCardsAction = async (): Promise<MoneyCards> => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error('money: sign in again to see your cards')
  const { client, householdId, userId } = viewer.value
  return createSupabaseMoneyCardsContainer({ client, householdId, userId }).getCards()
}

export const saveCardAction = async (draft: CardDraft) =>
  parsed(cardDraftSchema, draft, (app, value) => app.saveCard(value))

export const deleteCardAction = async (cardId: string) =>
  parsed(id, cardId, (app, value) => app.deleteCard(value))

export const addMccRulesAction = async (input: MccRulesInput) =>
  parsed(mccRulesSchema, input, (app, value) => app.addMccRules(value))

export const deleteMccRuleAction = async (ruleId: string) =>
  parsed(id, ruleId, (app, value) => app.deleteMccRule(value))

export const tickCardCheckAction = async (input: CardCheckInput) =>
  parsed(checkSchema, input, (app, value) => app.tickCardCheck(value))

export const untickCardCheckAction = async (checkId: string) =>
  parsed(id, checkId, (app, value) => app.untickCardCheck(value))

const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

const timeZoneSchema = z.string().min(1).max(64).refine(isTimeZone)

/**
 * Saves this phone's time zone on the person's Money row, so card reminders come at 9 AM where
 * they are.
 */
export const saveMoneyTimeZoneAction = async (
  timeZone: string,
): Promise<Result<null, MoneyError>> => {
  const zone = timeZoneSchema.safeParse(timeZone)
  if (!zone.success) return { ok: false, error: 'invalid-input' }
  const viewer = await getViewer()
  if (!viewer.ok) return { ok: false, error: 'signed-out' }
  await createSupabaseMoneyPrefsRepository(viewer.value).saveTimeZone(zone.data)
  return { ok: true, value: null }
}

/** Changes the signed-in person's own colours for some parts of Money; answers all of them. */
export const saveMoneyAccentsAction = async (
  changes: AccentChanges,
): Promise<Result<Accents, MoneyError>> => {
  const picks = accentChangesSchema.safeParse(changes)
  if (!picks.success) return { ok: false, error: 'invalid-input' }
  const viewer = await getViewer()
  if (!viewer.ok) return { ok: false, error: 'signed-out' }
  const prefs = createSupabaseMoneyPrefsRepository(viewer.value)
  return { ok: true, value: await prefs.saveAccents(picks.data) }
}

/** Sends a test card reminder to the signed-in person's own Money phones, from Settings. */
export const sendTestCardReminderAction = async () => sendMoneyTestReminder()
