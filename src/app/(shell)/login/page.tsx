import { Suspense } from 'react'
import { LoginForm } from '@/lib/auth/login-form'
import { supabaseEnv } from '@/lib/supabase/env'

const LoginPage = () => (
  <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
    <h1 className="hub-serif text-3xl font-semibold">Sign in</h1>
    {supabaseEnv() ? (
      <Suspense>
        <LoginForm />
      </Suspense>
    ) : (
      <p className="text-muted-foreground">Sign-in is not set up yet.</p>
    )}
  </main>
)

export default LoginPage
