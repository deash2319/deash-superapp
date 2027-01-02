import { describe, expect, it, vi } from 'vitest'
import { testBill } from '../domain/money-shared-expense.fixture'
import { testScan } from '../domain/money-scan.fixture'
import { createSupabaseScanRepository } from './money-scan.supabase-repository'
import { fakeDb, HOUSEHOLD, live } from './money-test-rows.fixture'

const scan = testScan()
const item = { ...live, scan_id: 'scan' }
const scanDbRow = {
  ...live,
  id: 'scan',
  spent_on: '2026-12-12',
  description: 'Steamboat House',
  paid_by: 'me',
  paid_by_friend: null,
  service_percent: 10,
  gst_percent: 9,
  present: ['me', 'ash', 'mei', 'jun'],
  created_by: 'me',
  created_at: scan.createdAt.toISOString(),
}

describe('Supabase receipts with friends', () => {
  it('reads one with its items in order', async () => {
    const { db } = fakeDb({
      'money.scans': [scanDbRow, { ...scanDbRow, id: 'gone', is_deleted: true }],
      'money.scan_items': [
        { ...item, id: 'i3', name: 'Beer', amount_cents: 1200, had: ['jun'], position: 2 },
        {
          ...item,
          id: 'i2',
          name: 'Prawn paste',
          amount_cents: 1500,
          had: ['me', 'mei'],
          position: 1,
        },
        {
          ...item,
          id: 'i1',
          name: 'Steamboat set',
          amount_cents: 4800,
          had: scan.present,
          position: 0,
        },
        {
          ...item,
          id: 'i0',
          name: 'Old',
          amount_cents: 1,
          had: ['me'],
          position: 0,
          is_deleted: true,
        },
      ],
    })
    const scans = createSupabaseScanRepository(db)
    expect(await scans.findById('scan')).toEqual(scan)
    expect(await scans.findById('gone')).toBeNull()
  })

  it('reads one that a friend paid', async () => {
    const { db } = fakeDb({
      'money.scans': [{ ...scanDbRow, paid_by: null, paid_by_friend: 'mei' }],
    })
    expect(await createSupabaseScanRepository(db).findById('scan')).toMatchObject({
      payer: { kind: 'friend', id: 'mei' },
    })
  })

  it('saves it with both parts in one call, and a part that is not there as null', async () => {
    const { db, onCall } = fakeDb()
    const save = vi.fn(() => 'saved')
    onCall('money.save_scan', save)
    const expense = testBill('bill', { scanId: 'scan', amountCents: 3777, otherOwesCents: 1439 })
    const scans = createSupabaseScanRepository(db)
    expect(await scans.save(scan, { expense, bill: null })).toBe('saved')
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        p_scan: expect.objectContaining({ id: 'scan', household_id: HOUSEHOLD, paid_by: 'me' }),
        p_items: [
          { id: 'i1', name: 'Steamboat set', amount_cents: 4800, had: scan.present, position: 0 },
          expect.objectContaining({ id: 'i2' }),
          expect.objectContaining({ id: 'i3' }),
        ],
        p_expense: expect.objectContaining({ id: 'bill', other_owes_cents: 1439 }),
        p_bill: null,
        p_shares: [],
      }),
    )
  })

  it('deletes it in one call, and throws when the database refuses', async () => {
    const { db, onCall } = fakeDb()
    const remove = vi.fn(() => 'saved')
    onCall('money.delete_scan', remove)
    const scans = createSupabaseScanRepository(db)
    await scans.softDelete('scan')
    expect(remove).toHaveBeenCalledWith({ p_id: 'scan' })
    await expect(scans.save(scan, { expense: null, bill: null })).rejects.toThrow(
      'save a receipt failed',
    )
  })
})
