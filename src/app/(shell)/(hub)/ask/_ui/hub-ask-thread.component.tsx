import { LoaderCircleIcon } from 'lucide-react'
import { isUnanswered, type AssistantMessage } from '@/lib/assistant/assistant-session.entity'
import { cn } from '@/lib/utils'

export type HubAskMessage = {
  /** The saved message's id; a question has one once the server has kept it. */
  id?: string
  role: 'user' | 'assistant'
  text: string
  /** Where the answer looked, shown under it. */
  looked?: readonly { id: string; label: string }[]
  /** An error reply, or a question that never got an answer: neither goes back to the AI. */
  isFailed?: boolean
}

/** A saved chat as the screen shows it: questions that never got an answer are marked. */
export const toHubAskMessages = (messages: readonly AssistantMessage[]): HubAskMessage[] =>
  messages.map((message) => ({
    id: message.id,
    role: message.role,
    text: message.text,
    looked: message.looked,
    isFailed: isUnanswered(message, messages),
  }))

type HubAskThreadProps = { messages: readonly HubAskMessage[]; isPending: boolean }

const Bubble = ({ message }: { message: HubAskMessage }) => {
  const isUser = message.role === 'user'
  return (
    <li className={cn('flex flex-col gap-1', isUser ? 'items-end' : 'items-start')}>
      <p
        role={!isUser && message.isFailed ? 'alert' : undefined}
        className={cn(
          'max-w-[85%] rounded-[20px] px-4 py-2.5 whitespace-pre-wrap',
          isUser ? 'bg-(--hub-hero) text-(--hub-hero-foreground)' : 'bg-card text-card-foreground',
          !isUser && message.isFailed && 'text-destructive',
        )}
      >
        {message.text}
      </p>
      {message.looked && message.looked.length > 0 && (
        <p className="px-2 text-xs text-(--hub-muted)">
          Looked at {message.looked.map((read) => read.label).join(', ')}
        </p>
      )}
    </li>
  )
}

/** The conversation, read out to screen readers as answers arrive. */
export const HubAskThread = ({ messages, isPending }: HubAskThreadProps) => (
  <ol role="log" aria-live="polite" aria-label="Conversation" className="flex flex-col gap-3">
    {messages.map((message, index) => (
      <Bubble key={message.id ?? index} message={message} />
    ))}
    {isPending && (
      <li role="status" className="flex items-center gap-2 px-2 text-sm text-(--hub-muted)">
        <LoaderCircleIcon aria-hidden className="size-4 animate-spin" />
        Looking at your data…
      </li>
    )}
  </ol>
)
