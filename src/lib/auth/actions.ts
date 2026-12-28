'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { safeNextPath } from './safe-next-path'
import { codeSchema, emailSchema } from './schemas'

export type LoginState =
  { step: 'email'; error?: string } | { step: 'code'; email: string; error?: string }

/** Emails a one-time code to an existing account. */
export const requestCode = async (formData: FormData): Promise<LoginState> => {
  const email = emailSchema.safeParse(formData.get('email'))
  if (!email.success) return { step: 'email', error: 'Enter a valid email address.' }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: false },
  })
  if (error?.status === 429) {
    return { step: 'email', error: 'Too many tries. Wait a minute, then try again.' }
  }
  // Other failures are logged, not shown, so the form never reveals which emails have accounts.
  if (error) console.error('signInWithOtp failed', error.code)
  return { step: 'code', email: email.data }
}

/** Signs in with the emailed code and returns to the page that asked for sign-in. */
export const verifyCode = async (email: string, formData: FormData): Promise<LoginState> => {
  const code = codeSchema.safeParse(formData.get('code'))
  const wrongCode = { step: 'code', email, error: 'That code did not work.' } as const
  if (!code.success) return wrongCode

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    email: emailSchema.parse(email),
    token: code.data,
    type: 'email',
  })
  if (error) return wrongCode
  redirect(safeNextPath(formData.get('next')))
}

export const signOut = async () => {
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: 'local' })
  redirect('/login')
}
