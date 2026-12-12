'use client'

import { useSearchParams } from 'next/navigation'
import { useActionState } from 'react'
import { requestCode, verifyCode, type LoginState } from './actions'

const field = 'h-12 w-full rounded-md border border-input bg-background px-3 text-base'
const button =
  'h-12 w-full rounded-md bg-primary font-medium text-primary-foreground disabled:opacity-50'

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
          <input className={field} type="email" name="email" autoComplete="email" required />
        </label>
      ) : (
        <label className="flex flex-col gap-1 text-sm">
          Code sent to {state.email}
          <input
            className={field}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
          />
        </label>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <button className={button} disabled={isPending}>
        {state.step === 'email' ? 'Send code' : 'Sign in'}
      </button>
    </form>
  )
}
