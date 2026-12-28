'use client'

import { SendHorizontalIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ASSISTANT_LIMITS } from '@/lib/assistant/assistant.constants'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'

type HubAskFormProps = { isPending: boolean; onSend: (question: string) => void }

/** Sits at the bottom, above the phone bar, so asking stays one-handed. */
export const HubAskForm = ({ isPending, onSend }: HubAskFormProps) => {
  const [question, setQuestion] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || isPending) return
    onSend(trimmed)
    setQuestion('')
  }

  return (
    <form
      onSubmit={submit}
      className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] flex gap-2 bg-background py-3 lg:bottom-0"
    >
      <Input
        aria-label="Your question"
        placeholder="Ask about our apps"
        value={question}
        maxLength={ASSISTANT_LIMITS.questionChars}
        onChange={(event) => setQuestion(event.target.value)}
        autoComplete="off"
      />
      <Button type="submit" size="icon" aria-label="Send" disabled={isPending || !question.trim()}>
        <SendHorizontalIcon aria-hidden />
      </Button>
    </form>
  )
}
