import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LoginForm } from './login-form'

vi.mock('next/navigation', () => ({
  usePathname: () => '/login',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('./actions', () => ({
  requestCode: async () => ({ step: 'code', email: 'a@test.local' }),
  verifyCode: async () => ({
    step: 'code',
    email: 'a@test.local',
    error: 'That code did not work.',
  }),
}))

describe('LoginForm', () => {
  it('asks for the code after the email, and reports a wrong one', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)

    await user.type(screen.getByLabelText('Email'), 'a@test.local')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.type(await screen.findByLabelText('Code sent to a@test.local'), '000000')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('That code did not work.')
  })
})
