import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import type { OutBreakRepository } from './aligner-out-break.repository'

type DeleteOutBreakDeps = { outBreaks: OutBreakRepository }

/** Removes a break from the day; the row is only marked deleted (ADR-0003). */
export const deleteOutBreak =
  ({ outBreaks }: DeleteOutBreakDeps) =>
  async (id: string): Promise<Result<void, AlignerError>> => {
    if (!(await outBreaks.findById(id))) return { ok: false, error: 'not-found' }
    await outBreaks.softDelete(id)
    return { ok: true, value: undefined }
  }
