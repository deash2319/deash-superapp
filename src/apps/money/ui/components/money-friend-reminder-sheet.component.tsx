'use client'

import { CopyIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { Textarea } from '@/lib/ui/textarea'
import { toast } from '@/lib/ui/toast'
import type { FriendAccount } from '../../domain/money-friend.entity'
import { reminderText } from '../../domain/money-friend-reminder.entity'

type ReminderProps = { account: FriendAccount; onDone: () => void }

const Reminder = ({ account, onDone }: ReminderProps) => {
  const [text, setText] = useState(() => reminderText(account))
  const fieldId = useId()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Some browsers refuse; the words are on the screen to copy by hand.
      return toast.error('Could not copy. Hold on the text to select and copy it.')
    }
    toast('Copied. Paste it wherever you talk.')
    onDone()
  }

  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={fieldId} className="sr-only">
        Message
      </label>
      <Textarea
        id={fieldId}
        value={text}
        rows={Math.min(14, text.split('\n').length + 2)}
        onChange={({ target }) => setText(target.value)}
        className="bg-secondary text-secondary-foreground"
      />
      <Button size="block" onClick={copy}>
        <CopyIcon aria-hidden />
        Copy
      </Button>
    </div>
  )
}

type MoneyFriendReminderSheetProps = {
  account: FriendAccount
  isOpen: boolean
  onClose: () => void
}

/** What a friend still owes you, as a message to change, copy and send yourself. */
export const MoneyFriendReminderSheet = ({
  account,
  isOpen,
  onClose,
}: MoneyFriendReminderSheetProps) => (
  <Sheet
    open={isOpen}
    onOpenChange={(open) => !open && onClose()}
    title={`Reminder for ${account.friend.name}`}
    description="Change the words if you like, then paste it anywhere. Money never sends it."
  >
    {isOpen && <Reminder account={account} onDone={onClose} />}
  </Sheet>
)
