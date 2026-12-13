'use server'

import { z } from 'zod'
import { generateObject, type AiError } from '@/integrations/ai/ai'
import type { Result } from '@/lib/result'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import {
  RECEIPT_PHOTO_TYPES,
  type ReceiptDraft,
  type ReceiptPhoto,
  type ReceiptReader,
  type ReceiptReadError,
} from '../application/money.ports'

const SYSTEM = `You read restaurant and shop receipts from Singapore for a bill-splitting app.
List every item that was charged, with its line total in dollars as printed (quantity included).
Leave out subtotals, totals, service charge, GST, rounding, payment and change lines.
A discount or a refund is its own item with a negative price.
Set hasService when the receipt adds a service charge, with its percent (usually 10).
Set hasGst when it adds GST on top of the prices, with its percent (9 since 2024).
place is the restaurant or shop name as printed, or an empty string if none.
If the photo is not a receipt, set isReceipt to false and leave items empty.`

const price = z.number().min(-100_000).max(100_000)
const percent = z.number().min(0).max(30)

/** What Gemini is asked for. No nulls, so the schema stays inside what Gemini reads well. */
const aiReceiptSchema = z.object({
  isReceipt: z.boolean(),
  place: z.string().max(200),
  items: z.array(z.object({ name: z.string().max(200), price })).max(60),
  hasService: z.boolean(),
  servicePercent: percent,
  hasGst: z.boolean(),
  gstPercent: percent,
})

type AiReceipt = z.output<typeof aiReceiptSchema>

const clip = (text: string, max: number) => text.trim().slice(0, max)
const roundPercent = (value: number) => Math.round(value * 100) / 100

/** Turns Gemini's answer into a draft for Split: cents, tidy names, and no empty lines. */
const toReceiptDraft = (ai: AiReceipt): ReceiptDraft => ({
  description: clip(ai.place, 120) || null,
  lines: ai.items
    .map((item) => ({ name: clip(item.name, 120), amountCents: Math.round(item.price * 100) }))
    .filter((line) => line.name !== '' && line.amountCents !== 0),
  servicePercent: ai.hasService ? roundPercent(ai.servicePercent) : 0,
  gstPercent: ai.hasGst ? roundPercent(ai.gstPercent) : 0,
})

const ERRORS: Record<AiError['kind'], ReceiptReadError> = {
  'not-configured': 'ai-unavailable',
  'rate-limited': 'ai-busy',
  blocked: 'unreadable',
  'invalid-output': 'unreadable',
  failed: 'unreadable',
}

/** The real reader: Gemini through the shared AI helper (ADR-0002). */
const geminiReadReceipt = async (
  photo: ReceiptPhoto,
): Promise<Result<ReceiptDraft, ReceiptReadError>> => {
  const result = await generateObject({
    task: 'money-receipt',
    system: SYSTEM,
    messages: [{ role: 'user', text: 'Read the items on this receipt.', images: [photo] }],
    schema: aiReceiptSchema,
  })
  if (!result.ok) {
    console.error('money receipt read failed', result.error.kind, result.error.detail ?? '')
    return { ok: false, error: ERRORS[result.error.kind] }
  }
  if (!result.value.isReceipt) return { ok: false, error: 'unreadable' }
  return { ok: true, value: toReceiptDraft(result.value) }
}

const photoSchema = z.object({
  mimeType: z.enum(RECEIPT_PHOTO_TYPES),
  base64: z.string().min(1).max(1_000_000),
})

const isSignedIn = async () => {
  if (!supabaseEnv()) return false
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return Boolean(data?.claims)
}

/**
 * Reads a receipt photo into items for Split. Runs on the server so the API key never reaches
 * the browser; only signed-in household members can use it.
 */
export const readReceiptAction: ReceiptReader = async (photo) => {
  const parsed = photoSchema.safeParse(photo)
  if (!parsed.success) return { ok: false, error: 'unreadable' }
  if (!(await isSignedIn())) return { ok: false, error: 'signed-out' }
  return geminiReadReceipt(parsed.data)
}
