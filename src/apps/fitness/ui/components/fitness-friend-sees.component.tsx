'use client'

import { useEffect } from 'react'
import { LoadingState } from '@/lib/ui/states'
import { SHARED_ITEM_LABELS } from '../../domain/fitness-friend-sharing.entity'
import type { Sharing } from '../hooks/use-fitness-sharing.hook'
import { FriendDay } from './fitness-friend-day.component'

type FriendSeesProps = { sharing: Sharing }

/**
 * Exactly what a friend gets: my card as the server would send it now, and the switches behind it.
 * Shown before every invite, sent or pasted.
 */
export const FriendSees = ({ sharing: { sharing, preview, loadPreview } }: FriendSeesProps) => {
  useEffect(() => {
    void loadPreview()
  }, [loadPreview])
  const on = ['Your first name', ...sharing.items.map((item) => SHARED_ITEM_LABELS[item].title)]

  return (
    <section aria-label="What they will see" className="flex flex-col gap-3">
      <h3 className="font-medium">They will see this, each day until you change it</h3>
      <p className="type-caption">{on.join(' · ')}</p>
      <div className="rounded-md border p-3.5">
        {preview === undefined && <LoadingState label="Making your card" />}
        {preview === null && (
          <p className="type-caption">Your card could not be made just now. Try again later.</p>
        )}
        {preview?.away && (
          <p className="type-caption">
            Sharing is paused, so they will only see that you are not sharing right now.
          </p>
        )}
        {preview && !preview.away && (
          <div className="flex flex-col gap-3">
            <p className="type-heading">{preview.name}</p>
            <FriendDay card={preview} />
          </div>
        )}
      </div>
    </section>
  )
}
