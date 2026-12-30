'use client'

import { useRef, useState } from 'react'

/** What the panel holds: a row's id, or `new` for an empty form. */
export type PanelKey = string

type Options = {
  /** Opened from an address like `/wedding/guests/<id>`. */
  initialOpen?: PanelKey | null
  /** After the panel closes, as when an address opened it and the list's own address comes back. */
  onClosed?: () => void
}

/**
 * Which row the desktop side panel holds (ADR-0021). Picking another row while the form
 * has unsaved changes asks first; closing puts focus back on the row that opened it. Picking
 * rows doesn't change the address.
 */
export const useSidePanel = ({ initialOpen = null, onClosed }: Options = {}) => {
  const [openKey, setOpenKey] = useState<PanelKey | null>(initialOpen)
  const [isDirty, setIsDirty] = useState(false)
  const [asking, setAsking] = useState<{ key: PanelKey; rowId?: string } | null>(null)
  const rowId = useRef<string | undefined>(undefined)

  const show = (key: PanelKey, fromRowId?: string) => {
    rowId.current = fromRowId
    setIsDirty(false)
    setAsking(null)
    setOpenKey(key)
  }

  /** Opens a row (or `new`); `fromRowId` is the element focus goes back to on close. */
  const pick = (key: PanelKey, fromRowId?: string) => {
    if (key === openKey) return
    if (openKey !== null && isDirty) return setAsking({ key, rowId: fromRowId })
    show(key, fromRowId)
  }

  const close = () => {
    const back = rowId.current
    setOpenKey(null)
    setIsDirty(false)
    setAsking(null)
    onClosed?.()
    if (back) document.getElementById(back)?.focus()
  }

  return {
    openKey,
    pick,
    close,
    isDirty,
    setIsDirty,
    /** True while "You have unsaved changes" waits for an answer. */
    isAsking: asking !== null,
    keepEditing: () => setAsking(null),
    discard: () => asking && show(asking.key, asking.rowId),
  }
}

export type SidePanelState = ReturnType<typeof useSidePanel>
