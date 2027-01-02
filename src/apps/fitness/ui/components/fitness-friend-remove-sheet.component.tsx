'use client'

import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { Friend } from '../../domain/fitness-friend-link.entity'

type RemoveSheetProps = {
  /** Null keeps the sheet closed. */
  friend: Friend | null
  onRemove: (id: string) => Promise<boolean>
  onClose: () => void
}

/** Asks once before a friend goes: the keys are wiped, so unlike other deletes it has no Undo. */
export const FriendRemoveSheet = ({ friend, onRemove, onClose }: RemoveSheetProps) => {
  const { isBusy, once } = useOneAtATime()
  const remove = ({ id, name }: Friend) =>
    once(async () => {
      if (await onRemove(id)) {
        toast(`Removed ${name}`)
        onClose()
      } else toast.error(`Could not remove ${name}. Try again.`)
    })

  return (
    <Sheet
      title={friend?.name ?? 'Friend'}
      description="Removing stops both of you from seeing each other at once. To connect again, one of you sends a new invite."
      open={friend !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
    >
      {friend && (
        <Button
          variant="destructive"
          size="block"
          disabled={isBusy}
          onClick={() => void remove(friend)}
        >
          Remove {friend.name}
        </Button>
      )}
    </Sheet>
  )
}
