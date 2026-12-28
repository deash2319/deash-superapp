'use client'

import { UploadIcon } from 'lucide-react'
import { useRef, type ChangeEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { useMoneyStore } from '../hooks/use-money-store.hook'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** Summary toast after an import: what was added, what was there already, what was skipped. */
export const importMessage = (summary: {
  added: number
  alreadyThere: number
  skippedPayments: number
  sorted: number
}) => {
  const parts = [`Added ${plural(summary.added, 'charge')}`]
  if (summary.sorted > 0) parts.push(`${summary.sorted} sorted by your rules`)
  if (summary.alreadyThere > 0) parts.push(`${summary.alreadyThere} already here`)
  if (summary.skippedPayments > 0) {
    parts.push(`${plural(summary.skippedPayments, 'card payment')} left out`)
  }
  return parts.join(', ')
}

/**
 * Adds a bank or card statement to Mine. CSV for now; PDF statements need the AI reader, which
 * comes once the shared AI helper is on main.
 */
export const MoneyStatementUpload = () => {
  const { run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const input = useRef<HTMLInputElement>(null)

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      toast.error('Export the statement as CSV from your bank, then upload that.')
      return
    }
    const text = await file.text()
    await once(() => run((app) => app.importStatement(text), importMessage))
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="secondary"
        size="block"
        disabled={isBusy}
        onClick={() => input.current?.click()}
      >
        <UploadIcon aria-hidden />
        {isBusy ? 'Adding charges…' : 'Upload statement (CSV)'}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        aria-label="Statement file"
        className="hidden"
        onChange={upload}
      />
      <p className="text-center type-caption">
        Charges you have already added are skipped, so uploading twice is safe.
      </p>
    </div>
  )
}
