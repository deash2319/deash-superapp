'use client'

import { HistoryIcon } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import type { AskInSessionValue } from '@/lib/assistant/assistant-ask-in-session.use-case'
import type { AiFailure } from '@/lib/assistant/assistant.ports'
import type { AskRequest } from '@/lib/assistant/assistant.types'
import { Button } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'
import type { Result } from '@/lib/result'
import type { AskError } from '../_server/hub-ask.actions'
import { HubAskForm } from './hub-ask-form.component'
import { HubAskThread, type HubAskMessage } from './hub-ask-thread.component'

export type AskAction = (request: AskRequest) => Promise<Result<AskInSessionValue, AskError>>

/** A saved chat to carry on, when the screen opens one. */
export type HubAskChat = { sessionId: string; messages: HubAskMessage[] }

type HubAskProps = {
  appNames: readonly string[]
  suggestions: readonly string[]
  ask: AskAction
  chat?: HubAskChat
}

const ERROR_COPY: Record<AiFailure | AskError, string> = {
  'not-configured': "The AI isn't set up on this version of the app yet.",
  'rate-limited': 'The free AI limit is used up for now. Try again in a minute.',
  failed: "I couldn't get an answer just now. Try again.",
  'invalid-question': 'Questions can be up to 500 characters.',
  'signed-out': 'Sign in again to keep asking.',
  'not-found': "This chat isn't here anymore. Start a new chat.",
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

const askSafely = async (ask: AskAction, request: AskRequest) => {
  try {
    return await ask(request)
  } catch {
    return { ok: false, error: 'failed' } as const
  }
}

/** The chat's address, so a reload or the back button opens the same chat. */
const showChatAddress = (sessionId: string | undefined) =>
  window.history.replaceState(null, '', sessionId ? `/ask/${sessionId}` : '/ask')

const lastQuestionIndex = (messages: readonly HubAskMessage[]) =>
  messages.findLastIndex((message) => message.role === 'user')

/** Marks the last question with its saved id, and whether it went unanswered. */
const settleQuestion = (messages: HubAskMessage[], id: string | undefined, isFailed: boolean) => {
  const last = lastQuestionIndex(messages)
  return messages.map((message, index) =>
    index === last ? { ...message, id: id ?? message.id, isFailed } : message,
  )
}

/** A chat with Ask, saved as it goes so it can be opened again from Past chats. */
export const HubAsk = ({ appNames, suggestions, ask, chat }: HubAskProps) => {
  const [sessionId, setSessionId] = useState(chat?.sessionId)
  const [messages, setMessages] = useState<HubAskMessage[]>(chat?.messages ?? [])
  const [isPending, startTransition] = useTransition()

  const lastQuestion = messages[lastQuestionIndex(messages)]
  const canRetry = !isPending && Boolean(sessionId && lastQuestion?.id && lastQuestion.isFailed)

  const run = (request: Omit<AskRequest, 'timeZone'>) =>
    startTransition(async () => {
      const result = await askSafely(ask, { ...request, timeZone: timeZone() })
      if (!result.ok) {
        setMessages((current) => [
          ...settleQuestion(current, undefined, true),
          { role: 'assistant', text: ERROR_COPY[result.error], isFailed: true },
        ])
        return
      }
      const { reply, questionId } = result.value
      if (result.value.sessionId !== sessionId) {
        setSessionId(result.value.sessionId)
        showChatAddress(result.value.sessionId)
      }
      setMessages((current) => [
        ...settleQuestion(current, questionId, !reply.ok),
        reply.ok
          ? { role: 'assistant', text: reply.value.text, looked: reply.value.looked }
          : { role: 'assistant', text: ERROR_COPY[reply.error], isFailed: true },
      ])
    })

  const send = (question: string) => {
    setMessages((current) => [...current, { role: 'user', text: question }])
    run({ sessionId, question })
  }

  const retry = () => {
    if (!lastQuestion?.id) return
    const index = lastQuestionIndex(messages)
    // The error under the question goes; the question stays and is asked again.
    setMessages((current) =>
      current
        .slice(0, index + 1)
        .map((message, i) => (i === index ? { ...message, isFailed: false } : message)),
    )
    run({ sessionId, retryOf: lastQuestion.id, question: lastQuestion.text })
  }

  const startNewChat = () => {
    setMessages([])
    setSessionId(undefined)
    showChatAddress(undefined)
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="hub-serif text-3xl font-semibold">Ask</h1>
          <p className="text-sm text-(--hub-muted)">Only you can see your chats.</p>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button variant="ghost" onClick={startNewChat} disabled={isPending}>
              New chat
            </Button>
          )}
          <Button variant="ghost" size="icon" asChild>
            <Link href="/ask/history" aria-label="Past chats">
              <HistoryIcon aria-hidden />
            </Link>
          </Button>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-3">
        {messages.length === 0 ? (
          <EmptyState
            title="Ask about our apps"
            message={`I can read ${appNames.join(', ') || 'no apps yet'}. I only read, never change anything.`}
            action={
              <div className="flex flex-col gap-2">
                {suggestions.map((suggestion) => (
                  <Button key={suggestion} variant="secondary" onClick={() => send(suggestion)}>
                    {suggestion}
                  </Button>
                ))}
              </div>
            }
          />
        ) : (
          <HubAskThread messages={messages} isPending={isPending} />
        )}
        {canRetry && (
          <Button variant="secondary" className="self-start" onClick={retry}>
            Try again
          </Button>
        )}
      </div>

      <HubAskForm isPending={isPending} onSend={send} />
    </div>
  )
}
