import type { Result } from '@/lib/result'
import type { Scan } from '../domain/money-scan.entity'
import type { MoneyError } from '../domain/money.constants'
import type { ScanRepository } from './money-scan.repository'

/** Reads a saved receipt with its items, to change it. */
export const getScan =
  ({ scans }: { scans: ScanRepository }) =>
  async (id: string): Promise<Result<Scan, MoneyError>> => {
    const scan = await scans.findById(id)
    return scan ? { ok: true, value: scan } : { ok: false, error: 'not-found' }
  }
