'use client'

import { ChevronRightIcon } from 'lucide-react'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { SheetAction } from '@/lib/ui/sheet-action'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { versionOf } from '../../domain/money-bill-version.entity'
import { amountDraftOf, readAmount, withRate } from '../../domain/money-amount-draft.entity'
import { formatMoney } from '../../domain/money-amount.entity'
import { bigOf } from '../../domain/money-category.entity'
import {
  dayOrToday,
  isDayKey,
  monthLabel,
  monthOfDay,
  toDayKey,
} from '../../domain/money-month.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { ruleWords } from '../../domain/money-shared-rule.entity'
import {
  inProportion,
  readSplit,
  savedSplit,
  startingSplit,
  type SplitDraft,
} from '../../domain/money-split-draft.entity'
import {
  CURRENCY,
  KEEP_ITEMS,
  MAX_DESCRIPTION_LENGTH,
  NOTE_MAX_LENGTH,
} from '../../domain/money.constants'
import { useMoneyRates } from '../hooks/use-money-rates.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'
import { MoneyAmountField } from './money-amount-field.component'
import { MoneyCategoryPicker } from './money-category-picker.component'
import { useOwesLine } from './money-expense-list.component'
import { MoneyField, MoneyFormError } from './money-form.component'
import { MoneyOptionRow } from './money-option-row.component'
import { MoneySplitFields } from './money-split-fields.component'
import { MoneyUnsentNotice } from './money-unsent-notice.component'
import { MoneyWhoPaid } from './money-who-paid.component'

/** The shared bill being edited, `'new'` for a new one, or null when the sheet is closed. */
export type ExpenseSheetTarget = SharedExpense | 'new' | null

type MoneyExpenseSheetProps = { target: ExpenseSheetTarget; onClose: () => void }

const countItems = (count: number) => (count === 1 ? '1 item' : `${count} items`)

type ScannedPartProps = { expense: SharedExpense; onLeave: () => void }

/** What the two of you had of a receipt with friends on it, and the way to that receipt. */
const ScannedPart = ({ expense, onLeave }: ScannedPartProps) => {
  const owesLine = useOwesLine()
  return (
    <Link
      href={MONEY_PATHS.savedScan(expense.scanId ?? '')}
      // The page behind is kept for the way back, and would still hold this sheet as it is now.
      onNavigate={onLeave}
      className="flex items-center gap-3 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{expense.description}</span>
        <span className="block">
          {formatMoney(expense.amountCents, { exact: true })} between the two of you.{' '}
          {owesLine(expense)}.
        </span>
        <span className="block">Change the receipt</span>
      </span>
      <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
    </Link>
  )
}

type ExpenseFormProps = { editing: SharedExpense | null; onDone: () => void }

const ExpenseForm = ({ editing, onDone }: ExpenseFormProps) => {
  const { data, month, today, run, queue, saveBill, retryBill, discardBill } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const { me, partner } = useMoneyNames()
  const owesLine = useOwesLine()
  const { rates, remember } = useMoneyRates()
  const [typedAmount, setAmount] = useState(() => amountDraftOf(editing))
  const amount = withRate(typedAmount, rates)
  const { amountCents: sgdCents, overseas } = readAmount(amount)
  const [paidBy, setPaidBy] = useState(editing?.paidBy ?? me.id)
  const [spentOn, setSpentOn] = useState(editing?.spentOn ?? toDayKey(today))
  const [note, setNote] = useState(editing?.note ?? '')
  const [categoryId, setCategoryId] = useState(() => {
    // One removed since is no longer there to pick, and a bill filed under it is refused.
    const isThere = data.usCategories.some(({ id }) => id === editing?.categoryId)
    return isThere ? (editing?.categoryId ?? null) : null
  })
  // Null follows the category's usual split. Once it is changed by hand, or the bill was logged
  // before, a new category leaves it alone.
  const [ownSplit, setOwnSplit] = useState<SplitDraft | null>(
    editing ? savedSplit(editing, me.id) : null,
  )
  const typeSplit = (next: SplitDraft) =>
    setOwnSplit(next.kind === 'exact' && sgdCents !== null ? { ...next, ofCents: sgdCents } : next)
  const category = data.usCategories.find(({ id }) => id === categoryId) ?? null
  // Without one, a new bill is sorted by itself; one that a person cleared is not.
  const isLeftToSort = editing === null || (editing.categoryId === null && editing.isToSort)
  const noneLabel = isLeftToSort ? 'Sorted for you' : 'No category'
  /** The category the sorting chose, while it still is the one. */
  const sortedAs = editing?.sortedBy === 'auto' && editing.categoryId === categoryId && category
  // The usual split is its big one's, whichever of them the bill is in.
  const bigCategory = bigOf(data.usCategories, categoryId)
  const pickedSplit = ownSplit ?? startingSplit(bigCategory, me.id)
  // Exact amounts are in SGD, so they follow the rate, the card, or a currency corrected later.
  const isOverseas = amount.currency !== CURRENCY || Boolean(editing?.overseas)
  const split = isOverseas ? inProportion(pickedSplit, sgdCents) : pickedSplit
  const [error, setError] = useState('')
  // Made once, so a second tap on Save sends the same bill and not another one.
  const [id] = useState(() => editing?.id ?? crypto.randomUUID())
  // An itemised bill keeps its items unless someone asks to split it another way.
  const [isResplitting, setIsResplitting] = useState(false)
  const itemised = editing && editing.items.length > 0 && !isResplitting ? editing : null
  // Your part of a receipt with friends: everything but the category and note is on the receipt.
  const scanned = editing?.scanId ? editing : null
  const kept = itemised ?? scanned

  const unsent = queue.find(({ draft, state }) => draft.id === id && state !== 'saved')
  /** The bill as it is in the database, which the other person may have changed since. */
  const current =
    [
      ...data.us.expenses,
      ...data.review.groups.flatMap(({ bills }) => bills.map(({ expense }) => expense)),
      ...data.paidBack.flatMap(({ bills }) => bills),
    ].find((expense) => expense.id === id) ?? null

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const typed = new FormData(event.currentTarget).get('description')
    const description = scanned ? scanned.description : String(typed ?? '')
    const amountCents = kept ? kept.amountCents : sgdCents
    if (description.trim() === '') return setError('Say what it was.')
    if (!kept && amount.currency !== CURRENCY && !overseas) {
      return setError(`Enter an amount in ${amount.currency}.`)
    }
    if (amountCents === null || amountCents <= 0) return setError('Enter an amount above $0.')
    if (!isDayKey(spentOn)) return setError('Pick a date.')
    const reading = kept ? null : readSplit(split, { amountCents, paidBy, meId: me.id })
    if (reading && !reading.ok) return setError(reading.message)
    // Shown in the list at once and sent in the background, so the form never waits.
    const opened = unsent?.error === 'changed-meanwhile' ? current : editing
    saveBill(
      {
        id,
        isNew: editing === null,
        spentOn,
        description,
        amountCents,
        overseas: kept ? kept.overseas : overseas,
        categoryId,
        paidBy,
        splitMode: reading ? reading.mode : KEEP_ITEMS,
        customCents: reading?.customCents ?? 0,
        percentSplit: reading?.percentSplit ?? null,
        note: note || null,
      },
      opened ? versionOf(opened) : undefined,
    )
    if (!kept) remember(amount.currency)
    const savedMonth = monthOfDay(spentOn)
    const expected = editing ? monthOfDay(editing.spentOn) : month
    if (savedMonth !== expected) toast(`Saving it in ${monthLabel(savedMonth, today)}`)
    onDone()
  }

  const dropItems = () => {
    if (!editing) return
    const items = countItems(editing.items.length)
    const question = `Split this bill another way? Saving then removes its ${items}, service and GST.`
    if (window.confirm(question)) setIsResplitting(true)
  }

  const remove = async () => {
    if (!editing) return
    const question = scanned
      ? `Delete ${scanned.description} for both of you, with what friends owe for it?`
      : 'Delete this bill for both of you?'
    if (!window.confirm(question)) return
    if (unsent?.draft.isNew) {
      discardBill(id)
      return onDone()
    }
    const result = await once(() => run((app) => app.deleteSharedExpense(id), 'Deleted'))
    // Already gone is as good as deleted; an edit of it that waits here has nothing left to change.
    if (!result?.ok && result?.error !== 'not-found') return
    discardBill(id)
    onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      {unsent?.state === 'refused' && (
        <MoneyUnsentNotice
          error={unsent.error}
          partnerName={partner?.name ?? 'The other person'}
          theirs={
            current && `${formatMoney(current.amountCents, { exact: true })}. ${owesLine(current)}`
          }
          isNew={unsent.draft.isNew}
          onRetry={() => {
            retryBill(id, current ? versionOf(current) : undefined)
            onDone()
          }}
          onDiscard={() => {
            discardBill(id)
            onDone()
          }}
        />
      )}
      {scanned ? (
        <ScannedPart expense={scanned} onLeave={onDone} />
      ) : (
        <>
          <MoneyField label="What was it">
            <Input
              name="description"
              defaultValue={editing?.description ?? ''}
              maxLength={MAX_DESCRIPTION_LENGTH}
              autoComplete="off"
            />
          </MoneyField>
          {!itemised && (
            <MoneyAmountField
              value={typedAmount}
              saved={editing && amountDraftOf(editing)}
              onChange={setAmount}
              today={toDayKey(today)}
            />
          )}
          <MoneyWhoPaid
            people={[{ id: me.id, name: 'You' }, ...(partner ? [partner] : [])]}
            value={paidBy}
            onChange={setPaidBy}
          />
          {itemised ? (
            <div className="flex flex-col gap-2 rounded-lg bg-secondary p-3 text-sm">
              <p>
                Split by {countItems(itemised.items.length)}:{' '}
                {formatMoney(itemised.amountCents, { exact: true })} in all, with{' '}
                {itemised.servicePercent ?? 0}% service and {itemised.gstPercent ?? 0}% GST. Your
                changes here keep them.
              </p>
              <Button type="button" variant="ghost" onClick={dropItems}>
                Change the amount or split
              </Button>
            </div>
          ) : (
            <MoneySplitFields
              value={split}
              onChange={typeSplit}
              amountCents={sgdCents}
              paidBy={paidBy}
              category={bigCategory}
            />
          )}
        </>
      )}
      <div className="flex flex-col border-t">
        <MoneyOptionRow
          label="Category"
          value={category ? [category.icon, category.name].filter(Boolean).join(' ') : noneLabel}
        >
          {sortedAs && (
            <p className="pb-3 type-caption">
              Sorted for you as {sortedAs.name}.
              {ruleWords(editing.description) && ' Pick another and it will be remembered.'}
            </p>
          )}
          <MoneyCategoryPicker
            categories={data.usCategories}
            value={category?.id ?? null}
            noneLabel={noneLabel}
            onChange={setCategoryId}
          />
        </MoneyOptionRow>
        {!scanned && (
          <MoneyOptionRow label="Date" value={dayOrToday(spentOn, today)}>
            <Input
              aria-label="Date"
              type="date"
              value={spentOn}
              onChange={({ target }) => setSpentOn(target.value)}
            />
          </MoneyOptionRow>
        )}
        <MoneyOptionRow label="Note" value={note || 'Optional'}>
          <Input
            aria-label="Note"
            value={note}
            maxLength={NOTE_MAX_LENGTH}
            autoComplete="off"
            onChange={({ target }) => setNote(target.value)}
          />
        </MoneyOptionRow>
      </div>
      <SheetAction
        after={
          editing && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={remove}
            >
              Delete bill
            </Button>
          )
        }
      >
        <MoneyFormError message={error} />
        <Button type="submit" size="block" disabled={isBusy}>
          Save
        </Button>
      </SheetAction>
    </form>
  )
}

/** Add or correct something one of you paid for both of you. Both of you see it in Us. */
export const MoneyExpenseSheet = ({ target, onClose }: MoneyExpenseSheetProps) => {
  const { partner } = useMoneyNames()
  const editing = target === 'new' ? null : target
  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={editing ? 'Edit bill' : 'Add a bill'}
      description={`You and ${partner?.name ?? 'your partner'} both see this.`}
    >
      {target !== null && (
        <ExpenseForm key={editing?.id ?? 'new'} editing={editing} onDone={onClose} />
      )}
    </Sheet>
  )
}
