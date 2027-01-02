'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useState } from 'react'
import { LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { isSameScan, type Scan } from '../../domain/money-scan.entity'
import { scanFormOf } from '../../domain/money-scan-form.entity'
import { MoneyPageHeader } from '../components/money-page-header.component'
import { MoneyScanFlow } from '../components/money-scan-flow.component'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'

const BACK = { href: MONEY_PATHS.record, label: 'Record' }

/** The receipt as it was read, and which reading the form on screen started from. */
type Opened = { scan: Scan | 'gone' | null; version: number }

/** Coming back to it keeps what was typed, unless the receipt has changed since. */
const withReading = (
  { scan, version }: Opened,
  result: { ok: true; value: Scan } | { ok: false },
): Opened => {
  if (!result.ok) return { scan: 'gone', version }
  const isSame = scan !== null && scan !== 'gone' && isSameScan(scan, result.value)
  return isSame ? { scan, version } : { scan: result.value, version: version + 1 }
}

/** A saved receipt, to change. Its part in Us and its part with friends change with it. */
export const MoneySavedScanScreen = ({ scanId }: { scanId: string }) => {
  const { run } = useMoneyStore()
  const router = useRouter()
  const [opened, setOpened] = useState<Opened>({ scan: null, version: 0 })

  const load = () => run((app) => app.getScan(scanId))
  const loadOnOpen = useEffectEvent(load)
  useEffect(() => {
    let isCurrent = true
    void loadOnOpen().then((result) => {
      if (isCurrent) setOpened((before) => withReading(before, result))
    })
    return () => {
      isCurrent = false
    }
  }, [scanId])

  const { scan, version } = opened
  if (scan === null) return <LoadingState />
  if (scan === 'gone') {
    return (
      <div className="flex flex-col gap-4">
        <MoneyPageHeader title="Receipt" back={BACK} />
        <p>This receipt could not be opened. It may have been deleted.</p>
      </div>
    )
  }

  const remove = async () => {
    const question = `Delete ${scan.description} for both of you, with what everyone owes for it? Payments stay as they are.`
    if (!window.confirm(question)) return
    const result = await run((app) => app.deleteScan(scanId), 'Deleted')
    if (result.ok) router.push(MONEY_PATHS.record)
  }

  return (
    <MoneyScanFlow
      key={version}
      id={scanId}
      initial={scanFormOf(scan)}
      seen={scan}
      back={BACK}
      onSaved={({ expense }) => {
        toast('Saved')
        router.push(expense ? MONEY_PATHS.record : MONEY_PATHS.friends)
      }}
      onRefused={(error) => {
        if (error === 'changed-meanwhile') {
          void load().then((result) => setOpened((before) => withReading(before, result)))
        }
      }}
      onDelete={remove}
    />
  )
}
