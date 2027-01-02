'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { LIST_COLOURS, type ListColour } from '../../domain/nook.constants'
import type { BookList } from '../../domain/nook-list.entity'
import { useNookStore } from '../hooks/use-nook-store.hook'
import { NookField } from './nook-field.component'
import { NookFormSheet } from './nook-form-sheet.component'

/** A list's colour as its theme token; the domain only knows its name. */
export const listColour = (colour: ListColour) => `var(--nook-list-${colour})`

const COLOUR_NAMES: Record<ListColour, string> = {
  leaf: 'Green',
  rose: 'Pink',
  plum: 'Purple',
  sea: 'Blue',
  sun: 'Yellow',
  clay: 'Orange',
}

type NookListSheetProps = { list: BookList | null; isOpen: boolean; onClose: () => void }

const ListForm = ({
  list,
  onClose,
  onDirty,
}: Pick<NookListSheetProps, 'list' | 'onClose'> & { onDirty: () => void }) => {
  const { run } = useNookStore()
  const [name, setName] = useState(list?.name ?? '')
  const [colour, setColour] = useState<ListColour>(list?.colour ?? 'leaf')
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    const saved = await run((app) =>
      app.saveList({ id: list?.id ?? null, draft: { name, colour } }),
    )
    setIsSaving(false)
    if (saved) onClose()
  }

  return (
    <form onSubmit={(event) => void save(event)} className="flex flex-col gap-5">
      <NookField
        label="Name"
        autoFocus
        maxLength={60}
        value={name}
        onChange={(event) => {
          onDirty()
          setName(event.target.value)
        }}
      />
      <div role="radiogroup" aria-label="Colour" className="flex justify-between">
        {LIST_COLOURS.map((option) => (
          <label
            key={option}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-transparent has-checked:border-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="colour"
              className="sr-only"
              aria-label={COLOUR_NAMES[option]}
              checked={option === colour}
              onChange={() => {
                onDirty()
                setColour(option)
              }}
            />
            <span
              aria-hidden
              className="size-8 rounded-full"
              style={{ background: listColour(option) }}
            />
          </label>
        ))}
      </div>
      <Button type="submit" size="block" disabled={isSaving || name.trim() === ''}>
        {list ? 'Save list' : 'Make list'}
      </Button>
    </form>
  )
}

/** Makes a list, or changes one's name and colour. */
export const NookListSheet = ({ list, isOpen, onClose }: NookListSheetProps) => {
  const [isDirty, setIsDirty] = useState(false)
  const close = () => {
    setIsDirty(false)
    onClose()
  }
  return (
    <NookFormSheet
      title={list ? 'Edit list' : 'New list'}
      isOpen={isOpen}
      onClose={close}
      isDirty={isDirty}
    >
      <ListForm list={list} onClose={close} onDirty={() => setIsDirty(true)} />
    </NookFormSheet>
  )
}
