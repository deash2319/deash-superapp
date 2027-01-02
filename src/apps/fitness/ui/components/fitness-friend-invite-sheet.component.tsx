'use client'

import { CopyIcon, ShareIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { FriendsApp } from '../../server/fitness-friend.client'
import type { Sharing } from '../hooks/use-fitness-sharing.hook'
import { FriendSees } from './fitness-friend-sees.component'

const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'

const copy = async (invite: string) => {
  try {
    await navigator.clipboard.writeText(invite)
    toast('Invite copied')
  } catch {
    toast.error('Could not copy. Press and hold the link to copy it.')
  }
}

const share = async (invite: string) => {
  try {
    await navigator.share({ text: invite })
  } catch {
    // Closing the phone's share sheet lands here too: the link is still on the screen.
  }
}

type InviteFormProps = { app: FriendsApp; sharing: Sharing }

/** Shows what the friend will see, then makes a link for them. */
const InviteForm = ({ app, sharing }: InviteFormProps) => {
  const [invite, setInvite] = useState<string | null>(null)
  const { isBusy, once } = useOneAtATime()

  const make = () =>
    once(async () => {
      const made = await app.invite().catch(() => null)
      if (made?.ok) setInvite(made.value)
      else toast.error('Could not make an invite. Check your connection and try again.')
    })

  return (
    <>
      <FriendSees sharing={sharing} />
      {invite === null ? (
        <Button size="block" disabled={isBusy} onClick={() => void make()}>
          Make an invite
        </Button>
      ) : (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Invite link</span>
            <Input readOnly value={invite} onFocus={(event) => event.target.select()} />
          </label>
          <p className="type-caption">
            Send it to one friend. They paste it into the Friends page of their own app, and you
            both see each other. It works once, for 7 days.
          </p>
          <div className="flex gap-2">
            {canShare() && (
              <Button className="flex-1" onClick={() => void share(invite)}>
                <ShareIcon />
                Share
              </Button>
            )}
            <Button
              className="flex-1"
              variant={canShare() ? 'secondary' : 'primary'}
              onClick={() => void copy(invite)}
            >
              <CopyIcon />
              Copy
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

type InviteSheetProps = InviteFormProps & { open: boolean; onClose: () => void }

export const FriendInviteSheet = ({ open, onClose, ...form }: InviteSheetProps) => (
  <Sheet title="Invite a friend" open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
    <InviteForm {...form} />
  </Sheet>
)
