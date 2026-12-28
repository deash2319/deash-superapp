'use client'

import { useMemo, useState, type FormEvent } from 'react'
import type { CategoryKind } from '../../domain/wedding.constants'
import { takenText } from '../components/wedding-group-editor.component'
import { useWeddingStore } from './use-wedding-store.hook'

/**
 * Everything Guests → Groups shows and does (ADR-0019, ADR-0021): every group in order with how
 * many people are in it, and the "new group" line. The phone and desktop views only draw it.
 */
export const useWeddingGroups = () => {
  const { data, run } = useWeddingStore()
  const [newName, setNewName] = useState('')
  const [newKind, setNewKind] = useState<CategoryKind>('circle')
  const [addError, setAddError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  const counts = useMemo(() => {
    const byGroup = new Map<string, number>()
    data.guestCategories.forEach((link) =>
      byGroup.set(link.categoryId, (byGroup.get(link.categoryId) ?? 0) + 1),
    )
    return byGroup
  }, [data.guestCategories])
  const groups = [...data.categories].sort(
    (a, b) =>
      (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!newName.trim()) return setAddError('Type the group’s name first.')
    const taken = takenText(newName, data.categories)
    if (taken) return setAddError(taken)
    setAddError(null)
    const name = newName
    if (
      await run(
        (app) => app.saveCategory({ id: null, name, kind: newKind }),
        `Added ${name.trim()}`,
      )
    ) {
      setNewName('')
      setNewKind('circle')
    }
  }

  return {
    data,
    newName,
    setNewName,
    newKind,
    setNewKind,
    addError,
    openId,
    setOpenId,
    counts,
    groups,
    add,
  }
}

export type WeddingGroups = ReturnType<typeof useWeddingGroups>
