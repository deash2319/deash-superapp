import { describe, expect, it } from 'vitest'
import {
  BILL_QUEUE_KEY,
  isSameBill,
  markSent,
  queueBill,
  readBillQueue,
  refusedElsewhere,
  withQueued,
  type QueuedBill,
} from './money-bill-queue.entity'
import { versionOf, versionOfDraft } from './money-bill-version.entity'
import type { SharedExpenseDraft } from './money-shared-expense-draft.entity'
import type { SharedExpense } from './money-shared-expense.entity'
import { MAX_BILL_VERSIONS } from './money.constants'

const now = new Date('2026-12-10T08:00:00.000Z')
const later = new Date('2026-12-10T08:00:05.000Z')
const at = { month: '2026-12', meId: 'me' }

const draft = (overrides: Partial<SharedExpenseDraft> = {}): SharedExpenseDraft => ({
  id: 'b1',
  isNew: true,
  spentOn: '2026-12-10',
  description: 'Power bill',
  amountCents: 12_000,
  overseas: null,
  categoryId: null,
  paidBy: 'me',
  splitMode: 'percent',
  customCents: 0,
  percentSplit: { personId: 'me', percent: 65 },
  note: null,
  ...overrides,
})

const queued = (
  overrides: Partial<SharedExpenseDraft> = {},
  state: QueuedBill['state'] = 'saving',
  rest: Partial<QueuedBill> = {},
): QueuedBill => ({
  draft: draft(overrides),
  queuedAt: now.toISOString(),
  state,
  seen: [],
  error: null,
  isRemoved: false,
  ...rest,
})

const saved = (overrides: Partial<SharedExpense> = {}): SharedExpense => ({
  id: 'lamp',
  spentOn: '2026-12-09',
  description: 'Lamp',
  amountCents: 5000,
  categoryId: null,
  paidBy: 'me',
  otherOwesCents: 2500,
  otherOwesPercent: null,
  servicePercent: null,
  gstPercent: null,
  items: [],
  note: null,
  overseas: null,
  sortedBy: null,
  isToSort: false,
  settledBy: null,
  scanId: null,
  createdBy: 'me',
  createdAt: new Date('2026-12-09T08:00:00.000Z'),
  ...overrides,
})

const names = (rows: ReturnType<typeof withQueued>) =>
  rows.map(({ expense, state }) => [expense.description, state])

describe('queueBill', () => {
  it('adds a bill at the end, to be sent', () => {
    const queue = queueBill([queued()], draft({ id: 'b2' }), later)
    expect(queue.map(({ draft: { id }, state }) => [id, state])).toEqual([
      ['b1', 'saving'],
      ['b2', 'saving'],
    ])
  })

  it('an edit of an unsent bill replaces it and stays new', () => {
    const edit = draft({ isNew: false, amountCents: 9000 })
    expect(queueBill([queued({}, 'refused'), queued({ id: 'b2' })], edit, later)).toEqual([
      queued({ ...edit, isNew: true }, 'saving', { queuedAt: later.toISOString() }),
      queued({ id: 'b2' }),
    ])
  })

  it('an edit of a saved bill replaces an edit still waiting, and stays an edit', () => {
    const edit = draft({ isNew: false, amountCents: 9000 })
    const [only] = queueBill([queued({ isNew: false }, 'waiting')], edit, later)
    expect(only?.draft).toEqual(edit)
  })
})

describe('the versions a bill is sent with', () => {
  const opened = versionOf(saved())
  const edit = draft({ id: 'lamp', isNew: false })

  it('starts from what the form was opened on, and keeps that through later edits', () => {
    const [first] = queueBill([], edit, now, opened)
    expect(first?.seen).toEqual([opened])
    const [second] = queueBill(first ? [first] : [], edit, later, versionOf(saved({ note: 'x' })))
    expect(second?.seen).toEqual([opened])
  })

  it('starts again from what is there now, once the person chose after a conflict', () => {
    const now2 = versionOf(saved({ amountCents: 1 }))
    const refused = queued({ id: 'lamp' }, 'refused', {
      seen: [opened],
      error: 'changed-meanwhile',
    })
    const [again] = queueBill([refused], edit, later, now2)
    expect(again).toMatchObject({ seen: [now2], error: null, draft: { isNew: false } })
  })

  it('adds each version once as it is sent, and keeps the first and the latest', () => {
    const once = markSent(queued())
    expect(once.seen).toEqual([versionOfDraft(draft(), null)])
    expect(markSent(once).seen).toHaveLength(1)
    const many = Array.from({ length: 40 }, (_, index) => index + 1).reduce(
      (bill, amountCents) => markSent({ ...bill, draft: draft({ amountCents }) }),
      queued({}, 'saving', { seen: [opened] }),
    )
    expect(many.seen).toHaveLength(MAX_BILL_VERSIONS)
    expect(many.seen[0]).toEqual(opened)
    expect(many.seen.at(-1)?.amountCents).toBe(40)
  })
})

describe('refusedElsewhere', () => {
  it('finds refused bills of other months, with the month that shows them', () => {
    const queue = [
      queued({}, 'refused'),
      queued({ id: 'b2', spentOn: '2026-11-30', description: 'Taxi' }, 'refused'),
      queued({ id: 'b3', spentOn: '2026-11-30' }, 'waiting'),
      queued({ id: 'b4', spentOn: '2026-11-30', splitMode: 'items' }, 'refused', {
        seen: [versionOf(saved({ spentOn: '2026-10-02' }))],
      }),
    ]
    expect(refusedElsewhere(queue, '2026-12')).toEqual([
      { id: 'b2', description: 'Taxi', month: '2026-11' },
      { id: 'b4', description: 'Power bill', month: '2026-10' },
    ])
  })
})

describe('withQueued', () => {
  it('leaves out a bill that is being removed', () => {
    const removed = queued({ id: 'lamp' }, 'waiting', { isRemoved: true })
    expect(withQueued([saved()], [removed], at)).toEqual([])
  })

  it('a queued new bill shows once, newest first', () => {
    const rows = withQueued([saved()], [queued()], at)
    expect(names(rows)).toEqual([
      ['Power bill', 'saving'],
      ['Lamp', null],
    ])
    expect(rows[0]?.expense).toMatchObject({ otherOwesCents: 4200, createdBy: 'me' })
  })

  it('a queued edit shows in place of the saved bill', () => {
    const edit = queued({ id: 'lamp', isNew: false, description: 'Desk lamp' }, 'waiting')
    expect(names(withQueued([saved()], [edit], at))).toEqual([['Desk lamp', 'waiting']])
  })

  it('a bill for another month is left out of this one', () => {
    expect(withQueued([], [queued({ spentOn: '2026-11-30' })], at)).toEqual([])
    const moved = queued({ id: 'lamp', isNew: false, spentOn: '2026-11-30' })
    expect(withQueued([saved()], [moved], at)).toEqual([])
  })

  it('a saved bill already in the data shows once', () => {
    const rows = withQueued([saved({ id: 'b1' })], [queued({}, 'saved')], at)
    expect(names(rows)).toEqual([['Power bill', 'saved']])
  })

  it('an itemised bill moved to another month stays where it was until it is saved', () => {
    const items = [
      { id: 'i1', name: 'Rice', amountCents: 5000, forWhom: 'both' as const, position: 0 },
    ]
    const moved = { id: 'lamp', isNew: false, splitMode: 'items' as const, spentOn: '2026-11-30' }
    const bill = saved({ items })
    expect(withQueued([bill], [queued(moved, 'refused')], at)).toEqual([
      { expense: bill, state: 'refused' },
    ])
    expect(withQueued([bill], [queued(moved, 'saved')], at)).toEqual([])
    // Looking at November, its items are not at hand, so it is not drawn with made-up ones.
    expect(withQueued([], [queued(moved)], { ...at, month: '2026-11' })).toEqual([])
  })
})

describe('the queue on the phone', () => {
  it('is kept for each person apart', () => {
    expect(BILL_QUEUE_KEY('me')).toBe('money-bill-queue:me')
  })

  it('reads a bill that has waited since before there were other currencies', () => {
    const queue = queueBill([], draft(), now)
    const before = JSON.parse(JSON.stringify(queue))
    delete before[0].draft.overseas
    expect(readBillQueue(JSON.stringify(before))).toEqual(queue)
  })

  it('reads back what was kept, and drops what it cannot read', () => {
    const text = JSON.stringify([queued({}, 'refused'), { draft: { id: 'broken' } }, 7])
    expect(readBillQueue(text)).toEqual([queued({}, 'refused')])
    expect(readBillQueue(null)).toEqual([])
    expect(readBillQueue('{"not":"a list"}')).toEqual([])
    expect(readBillQueue('not json')).toEqual([])
  })

  it('tells a bill from a newer edit of it', () => {
    expect(isSameBill(queued(), queued({}, 'waiting'))).toBe(true)
    expect(isSameBill(queued(), queued({ amountCents: 1 }))).toBe(false)
    expect(isSameBill(queued(), { ...queued(), isRemoved: true })).toBe(false)
    expect(isSameBill(queued(), { ...queued(), queuedAt: later.toISOString() })).toBe(false)
  })
})
