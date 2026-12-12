'use client'

import { useSearchParams } from 'next/navigation'
import { useActionState } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { requestCode, verifyCode, type LoginState } from './actions'

const submit = async (state: LoginState, formData: FormData) =>
  state.step === 'code' && formData.has('code')
    ? verifyCode(state.email, formData)
    : requestCode(formData)

export const LoginForm = () => {
  const next = useSearchParams().get('next') ?? '/'
  const [state, action, isPending] = useActionState(submit, { step: 'email' } as LoginState)

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      {state.step === 'email' ? (
        <label className="flex flex-col gap-1 text-sm">
          Email
          <Input type="email" name="email" autoComplete="email" required />
        </label>
      ) : (
        <label className="flex flex-col gap-1 text-sm">
          Code sent to {state.email}
          <Input name="code" inputMode="numeric" autoComplete="one-time-code" required />
        </label>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button size="block" disabled={isPending}>
        {state.step === 'email' ? 'Send code' : 'Sign in'}
      </Button>
    </form>
  )
}
