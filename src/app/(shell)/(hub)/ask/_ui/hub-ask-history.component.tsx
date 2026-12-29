'use client'

import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { TITLE_MAX, type AssistantSession } from '@/lib/assistant/assistant-session.entity'
import type { Result } from '@/lib/result'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { Input } from '@/lib/ui/input'
import { ListRow } from '@/lib/ui/list-row'
import { Sheet } from '@/lib/ui/sheet'
import { EmptyState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import type { ChatError } from '../_server/hub-ask.actions'

type ChatAction = (sessionId: string) => Promise<Result<void, ChatError>>

type HubAskHistoryProps = {
  sessions: readonly AssistantSession[]
  rename: (sessionId: string, title: string) => Promise<Result<void, ChatError>>
  remove: ChatAction
  restore: ChatAction
}

const dateFormat = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short' })

/** "12 Dec · 4 messages": when the chat was last used and how long it is. */
export const sessionSubtitle = (session: AssistantSession) =>
  `${dateFormat.format(session.lastMessageAt)} · ${session.messageCount} ${
    session.messageCount === 1 ? 'message' : 'messages'
  }`

const succeeded = async (action: Promise<Result<void, ChatError>>) => {
  try {
    return (await action).ok
  } catch {
    return false
  }
}

type RenameSheetProps = {
  session: AssistantSession | null
  onClose: () => void
  onSave: (session: AssistantSession, title: string) => void
}

const RenameSheet = ({ session, onClose, onSave }: RenameSheetProps) => {
  const [title, setTitle] = useState(session?.title ?? '')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (session && title.trim()) onSave(session, title.trim())
  }

  return (
    <Sheet title="Rename chat" open={session !== null} onOpenChange={(open) => !open && onClose()}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Input
          aria-label="Chat name"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(event) => setTitle(event.target.value)}
          autoFocus
        />
        <Button type="submit" disabled={!title.trim()}>
          Save
        </Button>
      </form>
    </Sheet>
  )
}

/** The person's own past chats: open one to carry on, rename it, or delete it with Undo. */
export const HubAskHistory = ({ sessions, rename, remove, restore }: HubAskHistoryProps) => {
  const [shown, setShown] = useState(sessions)
  const [renaming, setRenaming] = useState<AssistantSession | null>(null)

  const replace = (session: AssistantSession) =>
    setShown((current) => current.map((item) => (item.id === session.id ? session : item)))

  const saveTitle = async (session: AssistantSession, title: string) => {
    setRenaming(null)
    replace({ ...session, title })
    if (!(await succeeded(rename(session.id, title)))) {
      replace(session)
      toast.error("Couldn't rename the chat. Try again.")
    }
  }

  const bringBack = async (session: AssistantSession) => {
    if (!(await succeeded(restore(session.id)))) {
      toast.error("Couldn't bring the chat back.")
      return
    }
    setShown((current) =>
      [...current, session].toSorted(
        (a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime(),
      ),
    )
  }

  const deleteChat = async (session: AssistantSession) => {
    setShown((current) => current.filter((item) => item.id !== session.id))
    if (!(await succeeded(remove(session.id)))) {
      setShown((current) => [...current, session])
      toast.error("Couldn't delete the chat. Try again.")
      return
    }
    toast('Chat deleted', { action: { label: 'Undo', onClick: () => void bringBack(session) } })
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="hub-serif text-3xl font-semibold">Past chats</h1>
          <p className="text-sm text-(--hub-muted)">Only you can see these.</p>
        </div>
        <Button variant="ghost" asChild>
          <Link href="/ask">
            <PlusIcon aria-hidden />
            New chat
          </Link>
        </Button>
      </header>

      {shown.length === 0 ? (
        <EmptyState title="No chats yet" message="Chats you have with Ask show up here." />
      ) : (
        <Card isDense as="ul" className="flex flex-col divide-y rounded-xl">
          {shown.map((session) => (
            <li key={session.id} className="flex items-center">
              <ListRow asChild title={session.title} subtitle={sessionSubtitle(session)}>
                <Link href={`/ask/${session.id}`} />
              </ListRow>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Rename ${session.title}`}
                onClick={() => setRenaming(session)}
              >
                <PencilIcon aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${session.title}`}
                onClick={() => void deleteChat(session)}
              >
                <Trash2Icon aria-hidden />
              </Button>
            </li>
          ))}
        </Card>
      )}

      <RenameSheet
        key={renaming?.id ?? 'none'}
        session={renaming}
        onClose={() => setRenaming(null)}
        onSave={(session, title) => void saveTitle(session, title)}
      />
    </div>
  )
}
