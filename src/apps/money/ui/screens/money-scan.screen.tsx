'use client'

import { useEffect, useState } from 'react'
import { toast } from '@/lib/ui/toast'
import { toDayKey } from '../../domain/money-month.entity'
import {
  emptyScanForm,
  withNewLine,
  withReceipt,
  type ScanForm,
} from '../../domain/money-scan-form.entity'
import type { ScanBills } from '../../server/money.container'
import { MoneyScanCamera } from '../components/money-scan-camera.component'
import { MoneyScanFlow } from '../components/money-scan-flow.component'
import { MoneyScanSaved } from '../components/money-scan-saved.component'
import { useMoneyReceiptPhoto } from '../hooks/use-money-receipt-photo.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

type Step =
  | { kind: 'camera' }
  | { kind: 'receipt'; id: string; form: ScanForm }
  | { kind: 'saved'; description: string; bills: ScanBills }

/**
 * Scan: take a photo of a receipt or type it, say who was there and who had what. Each part then
 * goes where it belongs: what the two of you share to Us, and the rest to Friends.
 */
export const MoneyScanScreen = () => {
  const { today, run } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const shrinkPhoto = useMoneyReceiptPhoto()
  const [step, setStep] = useState<Step>({ kind: 'camera' })
  const [isReading, setIsReading] = useState(false)

  // Leaving the page keeps a receipt that is being typed, but is done with one that is saved.
  useEffect(() => () => setStep((last) => (last.kind === 'saved' ? { kind: 'camera' } : last)), [])

  const begin = (fill: (form: ScanForm) => ScanForm) => {
    const present = [me.id, ...(partner ? [partner.id] : [])]
    const form = fill(emptyScanForm({ meId: me.id, present, spentOn: toDayKey(today) }))
    setStep({ kind: 'receipt', id: crypto.randomUUID(), form })
  }

  const readPhoto = async (file: File) => {
    setIsReading(true)
    const photo = await shrinkPhoto(file)
    if (!photo) {
      setIsReading(false)
      toast.error('Could not open that photo. Try another one, or type the items in.')
      return
    }
    const result = await run(
      (app) => app.readReceipt(photo),
      'Receipt read. Check the items first.',
    )
    setIsReading(false)
    if (result.ok) begin((form) => withReceipt(form, result.value, () => crypto.randomUUID()))
  }

  const leave = () => {
    if (window.confirm('Leave this receipt? It is not saved.')) setStep({ kind: 'camera' })
  }

  if (step.kind === 'saved') {
    return <MoneyScanSaved {...step} onAgain={() => setStep({ kind: 'camera' })} />
  }
  if (step.kind === 'receipt') {
    return (
      <MoneyScanFlow
        key={step.id}
        id={step.id}
        initial={step.form}
        seen={null}
        back={{ label: 'the camera', onPress: leave }}
        onSaved={(bills, description) => setStep({ kind: 'saved', bills, description })}
      />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="type-title">Scan a receipt</h1>
      <MoneyScanCamera
        isReading={isReading}
        onPhoto={readPhoto}
        onTypeItems={() => begin((form) => withNewLine(form, crypto.randomUUID()))}
      />
    </div>
  )
}
