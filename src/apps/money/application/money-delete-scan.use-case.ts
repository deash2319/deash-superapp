import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { ScanRepository } from './money-scan.repository'

/** Removes a receipt with its part in Us and what friends owe for it. Payments stay. */
export const deleteScan =
  ({ scans }: { scans: ScanRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await scans.findById(id))) return { ok: false, error: 'not-found' }
    await scans.softDelete(id)
    return { ok: true, value: null }
  }
