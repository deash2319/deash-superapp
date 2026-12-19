'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { enterCode } from '../../server/wedding-guest.actions'

const ERRORS = {
  'wrong-code': 'We couldn’t find that code. Check the message we sent you, or just ask us.',
  'rate-limited': 'Too many tries — wait a few minutes, then try again.',
  'invalid-input': 'We couldn’t find that code. Check the message we sent you, or just ask us.',
} as const

/** The guest page before a code: only the code box, nothing else about the wedding (ADR-0018). */
export const WeddingGuestGateScreen = () => {
  const id = useId()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isChecking, setIsChecking] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsChecking(true)
    const result = await enterCode(new FormData(event.currentTarget))
    setIsChecking(false)
    if (!result.ok) return setError(ERRORS[result.error])
    setError(null)
    router.refresh()
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 className="wedding-display text-center text-4xl font-semibold">Deon & Ash</h1>
      <p className="mt-2 mb-8 text-center text-muted-foreground">
        Enter the code from your invitation to open your page.
      </p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <label htmlFor={`${id}-code`} className="text-sm font-semibold">
          Your code
        </label>
        <Input
          id={`${id}-code`}
          name="code"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={60}
          className="h-12 text-base"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={isChecking} className="h-12 text-base">
          {isChecking ? 'Checking…' : 'Open my page'}
        </Button>
      </form>
    </main>
  )
}
