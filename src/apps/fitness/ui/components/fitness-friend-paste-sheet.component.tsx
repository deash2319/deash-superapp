'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { Textarea } from '@/lib/ui/textarea'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { FriendsApp } from '../../server/fitness-friend.client'
import type { Sharing } from '../hooks/use-fitness-sharing.hook'
import { FriendSees } from './fitness-friend-sees.component'

type JoinFailure = Extract<Awaited<ReturnType<FriendsApp['join']>>, { ok: false }>['error']

const WHY: Record<JoinFailure, string> = {
  'not-an-invite': 'That is not a friend invite. Paste the whole link they sent you.',
  'same-app': 'That invite is from this same app. Send it to a friend who has their own.',
  'invite-used': 'That invite was already used or has expired. Ask for a new one.',
  'no-answer': 'Their app did not answer. Ask for a new invite and try again.',
  'signed-out': 'You are signed out. Sign in again to connect.',
}
const FAILED = 'Could not connect. Check your connection, then ask for a new invite.'

type PasteFormProps = { app: FriendsApp; sharing: Sharing; onConnected: () => void }

/** Shows what the friend will see, then connects with the invite they sent. */
const PasteForm = ({ app, sharing, onConnected }: PasteFormProps) => {
  const [pasted, setPasted] = useState('')
  const [why, setWhy] = useState<string | null>(null)
  const { isBusy, once } = useOneAtATime()

  const connect = (event: FormEvent) => {
    event.preventDefault()
    void once(async () => {
      setWhy(null)
      const joined = await app.join(pasted).catch(() => null)
      if (!joined) return setWhy(FAILED)
      if (!joined.ok) return setWhy(WHY[joined.error])
      toast(`You and ${joined.value.name} are connected`)
      onConnected()
    })
  }

  return (
    <form aria-label="Paste an invite" onSubmit={connect} className="flex flex-col gap-4">
      <FriendSees sharing={sharing} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Their invite</span>
        <Textarea
          rows={3}
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
          placeholder="Paste the link, or the whole message"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={why !== null}
          aria-describedby={why ? 'friend-paste-why' : undefined}
        />
      </label>
      {why && (
        <p id="friend-paste-why" role="alert" className="text-sm text-destructive">
          {why}
        </p>
      )}
      <Button type="submit" size="block" disabled={isBusy || !pasted.trim()}>
        {isBusy ? 'Connecting…' : 'Connect'}
      </Button>
    </form>
  )
}

type PasteSheetProps = PasteFormProps & { open: boolean; onClose: () => void }

export const FriendPasteSheet = ({ open, onClose, ...form }: PasteSheetProps) => (
  <Sheet title="Paste an invite" open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
    <PasteForm {...form} />
  </Sheet>
)
