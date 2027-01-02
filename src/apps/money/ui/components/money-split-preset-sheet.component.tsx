'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import {
  isPresetTaken,
  splitName,
  stopsFor,
  type SplitPreset,
} from '../../domain/money-split-preset.entity'
import { percentFor, toPercent } from '../../domain/money-split.entity'
import { MIN_SPLIT_PRESETS } from '../../domain/money.constants'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyFormError } from './money-form.component'
import { MoneyPercentFields, pairFrom, type PercentPair } from './money-percent-fields.component'

/** A stop to change, or null for a new one. */
export type SplitPresetTarget = { preset: SplitPreset | null }

type MoneySplitPresetSheetProps = {
  /** Null while the sheet is closed. */
  target: SplitPresetTarget | null
  partnerName: string
  onClose: () => void
}

type SplitPresetFormProps = Omit<MoneySplitPresetSheetProps, 'target'> & SplitPresetTarget

const SplitPresetForm = ({ preset, partnerName, onClose }: SplitPresetFormProps) => {
  const { data, run } = useMoneyStore()
  const { me } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()
  const [pair, setPair] = useState<PercentPair>(() =>
    preset ? pairFrom(percentFor(preset, me.id)) : { mine: '', theirs: '' },
  )
  const [error, setError] = useState('')
  const canRemove = stopsFor(data.splitPresets, me.id).length > MIN_SPLIT_PRESETS

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const percent = toPercent(pair.mine)
    if (percent === null) return setError('Each percentage has to be from 0 to 100.')
    const draft = { personId: me.id, percent }
    if (isPresetTaken(data.splitPresets, { ...draft, exceptId: preset?.id })) {
      return setError('You already have that split.')
    }
    const result = await once(() =>
      run((app) => app.saveSplitPreset({ id: preset?.id ?? null, ...draft }), 'Saved'),
    )
    if (result?.ok) onClose()
  }

  const remove = async ({ id, personId, percent }: SplitPreset) => {
    const result = await once(() => run((app) => app.deleteSplitPreset(id)))
    if (!result?.ok) return
    onClose()
    toastWithUndo(
      `Removed ${splitName(percentFor({ personId, percent }, me.id), partnerName)}`,
      () => run((app) => app.saveSplitPreset({ id: null, personId, percent })),
    )
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <MoneyPercentFields
        partnerName={partnerName}
        value={pair}
        onChange={(next) => {
          setError('')
          setPair(next)
        }}
      />
      <MoneyFormError message={error} />
      <Button type="submit" size="block" disabled={isBusy}>
        Save
      </Button>
      {preset && canRemove && (
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          disabled={isBusy}
          onClick={() => remove(preset)}
        >
          Remove
        </Button>
      )}
    </form>
  )
}

/** Adds a stop to the split slider, or changes or removes one. */
export const MoneySplitPresetSheet = ({
  target,
  partnerName,
  onClose,
}: MoneySplitPresetSheetProps) => (
  <Sheet
    open={target !== null}
    onOpenChange={(isOpen) => !isOpen && onClose()}
    title={target?.preset ? 'Change this split' : 'Add a split'}
    description={`You and ${partnerName} both get it on the slider.`}
  >
    {target && (
      <SplitPresetForm
        key={target.preset?.id ?? 'new'}
        preset={target.preset}
        partnerName={partnerName}
        onClose={onClose}
      />
    )}
  </Sheet>
)
