'use client'

import { EyeIcon } from 'lucide-react'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { sharedProgressLabel } from '../screens/aligner-choose.screen'

/** Says whose treatment is showing and that it is view only; the person switch goes back. */
export const AlignerViewingBanner = () => {
  const { shared } = useAlignerStore()
  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-3 rounded-lg bg-(--aligner-highlight-soft) px-4 py-2 text-(--aligner-highlight-text)"
    >
      <EyeIcon aria-hidden className="size-5 shrink-0" />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-bold">Viewing {sharedProgressLabel(shared?.wearerName ?? null)}</span>
        <span className="block">View only</span>
      </p>
    </div>
  )
}
