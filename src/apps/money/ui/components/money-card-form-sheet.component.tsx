'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { monthName } from '../../domain/money-card-date.entity'
import {
  CARD_ISSUER_MAX,
  CARD_NAME_MAX,
  CARD_NOTES_MAX,
  CARD_REWARD_LABELS,
  CARD_REWARD_TYPES,
  CARD_TERMS_NOTES_MAX,
  isCardYear,
  isDayOfMonth,
  isLastFour,
  isTermsUrl,
  looksLikeCardNumber,
  type CardRewardType,
  type MoneyCard,
} from '../../domain/money-card.entity'
import type { CardDraft } from '../../server/money-cards.container'
import { useMoneyCards } from '../hooks/use-money-cards.hook'
import { MoneyField, MoneyFormError, moneySelectClass } from './money-form.component'

/** The card being edited, `'new'` for a new one, or null when the sheet is closed. */
export type CardFormTarget = MoneyCard | 'new' | null

type MoneyCardFormSheetProps = {
  target: CardFormTarget
  onClose: () => void
  /** Told the card that was saved, so the sheet behind can show it. */
  onSaved?: (card: MoneyCard) => void
}

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)
const DAYS = Array.from({ length: 31 }, (_, index) => index + 1)

const textareaClass =
  'min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** `28` or `2028`, as printed on a card, into a year; null when it is neither. */
export const readExpiryYear = (text: string) => {
  const value = text.trim()
  if (/^\d{2}$/.test(value)) return 2000 + Number(value)
  if (/^\d{4}$/.test(value)) return Number(value)
  return null
}

const numberOrNull = (text: string) => (text === '' ? null : Number(text))
const textOrNull = (text: string) => (text.trim() === '' ? null : text.trim())

type Read = { draft: CardDraft } | { error: string }

/** The form's fields as a draft, or the first thing wrong with them, in words. */
export const readCardForm = (form: FormData, id: string | null): Read => {
  const read = (name: string) => String(form.get(name) ?? '')
  const name = read('name').trim()
  const issuer = textOrNull(read('issuer'))
  const lastFour = textOrNull(read('lastFour'))
  const expiryMonth = numberOrNull(read('expiryMonth'))
  const expiryYearText = read('expiryYear').trim()
  const expiryYear = expiryYearText === '' ? null : readExpiryYear(expiryYearText)
  const feeCheckMonth = numberOrNull(read('feeCheckMonth'))
  const feeCheckDay = numberOrNull(read('feeCheckDay'))
  const termsUrl = textOrNull(read('termsUrl'))
  const termsNotes = textOrNull(read('termsNotes'))
  const notes = textOrNull(read('notes'))

  if (name === '') return { error: 'Give the card a name, such as the one on the card.' }
  if (name.length > CARD_NAME_MAX) return { error: `Keep the name under ${CARD_NAME_MAX} letters.` }
  if (issuer && issuer.length > CARD_ISSUER_MAX) {
    return { error: `Keep the bank's name under ${CARD_ISSUER_MAX} letters.` }
  }
  if (lastFour !== null && !isLastFour(lastFour)) {
    return { error: 'Type only the last four digits of the card, or leave it empty.' }
  }
  if ((expiryMonth === null) !== (expiryYearText === '')) {
    return { error: 'Give the expiry month and year together, or leave both empty.' }
  }
  if (expiryYearText !== '' && (expiryYear === null || !isCardYear(expiryYear))) {
    return { error: 'Type the expiry year as printed on the card, such as 28 or 2028.' }
  }
  if ((feeCheckMonth === null) !== (feeCheckDay === null)) {
    return { error: 'Pick both the month and the day for the annual fee check, or neither.' }
  }
  if (feeCheckMonth !== null && feeCheckDay !== null && !isDayOfMonth(feeCheckMonth, feeCheckDay)) {
    return { error: `${monthName(feeCheckMonth)} has no day ${feeCheckDay}.` }
  }
  if (termsUrl !== null && !isTermsUrl(termsUrl)) {
    return { error: 'The terms link must start with https://.' }
  }
  if (termsNotes && termsNotes.length > CARD_TERMS_NOTES_MAX) {
    return { error: `Keep the terms notes under ${CARD_TERMS_NOTES_MAX} letters.` }
  }
  if (notes && notes.length > CARD_NOTES_MAX) {
    return { error: `Keep the notes under ${CARD_NOTES_MAX} letters.` }
  }
  const texts = [name, issuer, termsNotes, notes, termsUrl]
  if (texts.some((text) => text !== null && looksLikeCardNumber(text))) {
    return { error: 'That looks like a whole card number. Keep only the last four digits here.' }
  }
  return {
    draft: {
      id,
      name,
      issuer,
      lastFour,
      rewardType: read('rewardType') as CardRewardType,
      expiryMonth,
      expiryYear,
      feeCheckMonth,
      feeCheckDay,
      billCheckDay: numberOrNull(read('billCheckDay')),
      termsUrl,
      termsNotes,
      termsCheckedOn: textOrNull(read('termsCheckedOn')),
      notes,
    },
  }
}

/** The year as the field shows it: two digits, as printed on the card. */
const yearField = (year: number | undefined) => (year === undefined ? '' : String(year).slice(-2))

/**
 * Adds a card or changes one of your own: its name, expiry, the days to check the bill and to
 * ask for the annual fee to be waived, and the bank's terms. Never the card number.
 */
export const MoneyCardFormSheet = ({ target, onClose, onSaved }: MoneyCardFormSheetProps) => {
  const { run } = useMoneyCards()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const editing = target === 'new' ? null : target

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const read = readCardForm(new FormData(event.currentTarget), editing?.id ?? null)
    if ('error' in read) return setError(read.error)
    setError('')
    const result = await once(() => run((app) => app.saveCard(read.draft), 'Card saved'))
    if (result?.ok) {
      onSaved?.(result.value)
      close()
    }
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={editing ? 'Edit card' : 'Add a card'}
      description="You both see it. Never type the card number or the security code here."
    >
      {target !== null && (
        <form key={editing?.id ?? 'new'} onSubmit={save} className="flex flex-col gap-3">
          <MoneyField label="Card name">
            <Input name="name" defaultValue={editing?.name ?? ''} autoComplete="off" />
          </MoneyField>
          <div className="flex gap-3">
            <MoneyField label="Bank (optional)">
              <Input name="issuer" defaultValue={editing?.issuer ?? ''} autoComplete="off" />
            </MoneyField>
            <MoneyField label="Last 4 digits (optional)">
              <Input
                name="lastFour"
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                defaultValue={editing?.lastFour ?? ''}
              />
            </MoneyField>
          </div>
          <MoneyField label="Rewards">
            <select
              name="rewardType"
              defaultValue={editing?.rewardType ?? 'cashback'}
              className={moneySelectClass}
            >
              {CARD_REWARD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {CARD_REWARD_LABELS[type]}
                </option>
              ))}
            </select>
          </MoneyField>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="type-caption">Expires (as printed, MM/YY)</legend>
            <div className="flex gap-3">
              <MoneyField label="Expiry month">
                <select
                  name="expiryMonth"
                  defaultValue={editing?.expiry?.month ?? ''}
                  className={moneySelectClass}
                >
                  <option value="">Not set</option>
                  {MONTHS.map((month) => (
                    <option key={month} value={month}>
                      {String(month).padStart(2, '0')} ({monthName(month).slice(0, 3)})
                    </option>
                  ))}
                </select>
              </MoneyField>
              <MoneyField label="Expiry year">
                <Input
                  name="expiryYear"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="28"
                  autoComplete="off"
                  defaultValue={yearField(editing?.expiry?.year)}
                />
              </MoneyField>
            </div>
          </fieldset>
          <MoneyField label="Check the bill is paid on">
            <select
              name="billCheckDay"
              defaultValue={editing?.billCheckDay ?? ''}
              className={moneySelectClass}
            >
              <option value="">No monthly check</option>
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  Day {day} of each month{day > 28 ? ' (or the last day)' : ''}
                </option>
              ))}
            </select>
          </MoneyField>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="type-caption">Ask for the annual fee to be waived on</legend>
            <div className="flex gap-3">
              <MoneyField label="Fee check month">
                <select
                  name="feeCheckMonth"
                  defaultValue={editing?.feeCheck?.month ?? ''}
                  className={moneySelectClass}
                >
                  <option value="">No yearly check</option>
                  {MONTHS.map((month) => (
                    <option key={month} value={month}>
                      {monthName(month)}
                    </option>
                  ))}
                </select>
              </MoneyField>
              <MoneyField label="Fee check day">
                <select
                  name="feeCheckDay"
                  defaultValue={editing?.feeCheck?.day ?? ''}
                  className={moneySelectClass}
                >
                  <option value="">Day</option>
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </MoneyField>
            </div>
          </fieldset>
          <MoneyField label="Link to the terms (optional)">
            <Input
              name="termsUrl"
              type="url"
              inputMode="url"
              placeholder="https://"
              autoComplete="off"
              defaultValue={editing?.terms.url ?? ''}
            />
          </MoneyField>
          <MoneyField label="What the terms say (optional)">
            <textarea
              name="termsNotes"
              className={textareaClass}
              defaultValue={editing?.terms.notes ?? ''}
            />
          </MoneyField>
          <MoneyField label="Terms last checked on (optional)">
            <Input
              name="termsCheckedOn"
              type="date"
              defaultValue={editing?.terms.checkedOn ?? ''}
            />
          </MoneyField>
          <MoneyField label="Notes (optional)">
            <textarea name="notes" className={textareaClass} defaultValue={editing?.notes ?? ''} />
          </MoneyField>
          <MoneyFormError message={error} />
          <Button type="submit" size="block" disabled={isBusy}>
            Save card
          </Button>
        </form>
      )}
    </Sheet>
  )
}
