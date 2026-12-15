import Link from 'next/link'
import { Button } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'

/** A chat that was deleted, or was never this person's: both read the same, on purpose. */
export const HubAskMissing = () => (
  <div className="flex flex-1 flex-col px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
    <EmptyState
      title="This chat isn't here"
      message="It may have been deleted. Your other chats are under Past chats."
      action={
        <div className="flex flex-col gap-2">
          <Button asChild>
            <Link href="/ask">New chat</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/ask/history">Past chats</Link>
          </Button>
        </div>
      }
    />
  </div>
)
