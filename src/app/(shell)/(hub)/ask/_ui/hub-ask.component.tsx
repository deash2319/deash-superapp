'use client'

import { useState, useTransition } from 'react'
import type { AssistantReply } from '@/lib/assistant/assistant-ask.use-case'
import type { AskRequest } from '@/lib/assistant/assistant.types'
import { Button } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'
import type { Result } from '@/lib/result'
import type { AskError } from '../_server/hub-ask.actions'
import { HubAskForm } from './hub-ask-form.component'
import { HubAskThread, type HubAskMessage } from './hub-ask-thread.component'

export type AskAction = (request: AskRequest) => Promise<Result<AssistantReply, AskError>>

type HubAskProps = { appNames: readonly string[]; suggestions: readonly string[]; ask: AskAction }

const ERROR_COPY: Record<AskError, string> = {
  'not-configured': "The AI isn't set up on this version of the app yet.",
  'rate-limited': 'The free AI limit is used up for now. Try again in a minute.',
  failed: "I couldn't get an answer just now. Try again.",
  'invalid-question': 'Questions can be up to 500 characters.',
  'signed-out': 'Sign in again to keep asking.',
}

const toHistory = (messages: readonly HubAskMessage[]) =>
  messages.filter((message) => !message.isFailed).map(({ role, text }) => ({ role, text }))

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

const askSafely = async (ask: AskAction, request: AskRequest) => {
  try {
    return await ask(request)
  } catch {
    return { ok: false, error: 'failed' } as const
  }
}

/** A chat kept in this screen only: leaving or starting a new chat forgets it. */
export const HubAsk = ({ appNames, suggestions, ask }: HubAskProps) => {
  const [messages, setMessages] = useState<HubAskMessage[]>([])
  const [isPending, startTransition] = useTransition()

  const send = (question: string) => {
    const history = toHistory(messages)
    setMessages((current) => [...current, { role: 'user', text: question }])
    startTransition(async () => {
      const result = await askSafely(ask, { question, history, timeZone: timeZone() })
      setMessages((current) =>
        result.ok
          ? [
              ...current,
              { role: 'assistant', text: result.value.text, looked: result.value.looked },
            ]
          : [
              ...current.map((message, index) =>
                index === current.length - 1 ? { ...message, isFailed: true } : message,
              ),
              { role: 'assistant', text: ERROR_COPY[result.error], isFailed: true },
            ],
      )
    })
  }

  return (
    <div className="flex flex-1 flex-col gap-4 px-5 pt-8 lg:px-14 lg:pt-12">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="hub-serif text-3xl font-semibold">Ask</h1>
          <p className="text-sm text-(--hub-muted)">Answers from sample data for now.</p>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" onClick={() => setMessages([])} disabled={isPending}>
            New chat
          </Button>
        )}
      </header>

      <div className="flex-1">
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
      </div>

      <HubAskForm isPending={isPending} onSend={send} />
    </div>
  )
}
