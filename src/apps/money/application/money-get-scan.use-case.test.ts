import { describe, expect, it } from 'vitest'
import { testScan } from '../domain/money-scan.fixture'
import { testFriendRepositories } from './money-friend.fixture'
import { getScan } from './money-get-scan.use-case'
import { createMemoryScanRepository } from './money-scan.memory-repository'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'

describe('getScan', () => {
  it('reads one that is there, and says when it is not', async () => {
    const scans = createMemoryScanRepository([testScan()], {
      expenses: createMemorySharedExpenseRepository(),
      friendBills: testFriendRepositories().friendBills,
    })
    const read = getScan({ scans })
    expect(await read('scan')).toEqual({ ok: true, value: testScan() })
    await scans.softDelete('scan')
    expect(await read('scan')).toEqual({ ok: false, error: 'not-found' })
  })
})
