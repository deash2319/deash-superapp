'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { HubPrefsError, HubScreen } from '@/lib/hub-prefs/hub-prefs.entity'
import type { WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'
import type { Result } from '@/lib/result'
import { toast } from '@/lib/ui/toast'

export type SaveHubWidgets = (
  screen: HubScreen,
  widgets: WidgetPlacement[] | null,
) => Promise<Result<null, HubPrefsError>>

type Options = {
  screen: HubScreen
  /** What the person saved for this screen; null when they never arranged it. */
  saved: readonly WidgetPlacement[] | null
  starting: readonly WidgetPlacement[]
  /** The widgets the server has drawn. One that is missing is asked for after the save. */
  drawnIds: readonly string[]
  save: SaveHubWidgets
}

const COULD_NOT_SAVE = "Couldn't save your home page. Check your connection and try again."

/**
 * The arrangement of one screen. A change shows at once and is saved behind it, one save at a
 * time with only the newest kept waiting, so quick moves never land in the wrong order. When a
 * save fails the page stays as it is and says so; the next change, or Try again, saves it all.
 */
export const useHubLayout = ({ screen, saved, starting, drawnIds, save }: Options) => {
  const router = useRouter()
  // null: the starting page, which is what is saved for it too.
  const [own, setOwn] = useState<readonly WidgetPlacement[] | null>(saved)
  const [isSaving, setIsSaving] = useState(false)
  const waiting = useRef<{ widgets: readonly WidgetPlacement[] | null } | null>(null)
  const isRunning = useRef(false)
  const drawn = useRef(drawnIds)
  useEffect(() => {
    drawn.current = drawnIds
  }, [drawnIds])

  // Try again calls the newest `change`, which does not exist yet while it is being made.
  const again = useRef<(widgets: readonly WidgetPlacement[] | null) => void>(() => {})

  // Arranged on another device, and read again here: take it, unless a change here is on its way.
  const savedKey = JSON.stringify(saved)
  const [seenKey, setSeenKey] = useState(savedKey)
  if (savedKey !== seenKey && !isSaving) {
    setSeenKey(savedKey)
    setOwn(saved)
  }

  const change = useCallback(
    async (widgets: readonly WidgetPlacement[] | null) => {
      setOwn(widgets)
      waiting.current = { widgets }
      if (isRunning.current) return
      isRunning.current = true
      setIsSaving(true)
      let latest = waiting.current
      let hasFailed = false
      while (waiting.current) {
        latest = waiting.current
        waiting.current = null
        const list = latest.widgets && [...latest.widgets]
        const result = await save(screen, list).catch(() => null)
        hasFailed = !result?.ok
      }
      isRunning.current = false
      setIsSaving(false)
      if (hasFailed) {
        toast.error(COULD_NOT_SAVE, {
          action: { label: 'Try again', onClick: () => again.current(latest.widgets) },
        })
        return
      }
      const isMissing = (latest.widgets ?? starting).some(({ id }) => !drawn.current.includes(id))
      if (isMissing) router.refresh()
    },
    [router, save, screen, starting],
  )

  useEffect(() => {
    again.current = (widgets) => void change(widgets)
  }, [change])

  return { list: own ?? starting, isOwn: own !== null, change }
}
