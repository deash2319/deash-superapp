import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LoginForm } from './login-form'

const at = vi.hoisted(() => ({ pathname: '/login', search: '' }))
vi.mock('next/navigation', () => ({
  usePathname: () => at.pathname,
  useSearchParams: () => new URLSearchParams(at.search),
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

  it.each([
    ['/login', '', '/'],
    ['/login', 'next=/money', '/money'],
    ['/pins', '', '/pins'],
    ['/oauth/consent', 'authorization_id=a1', '/oauth/consent?authorization_id=a1'],
  ])('from %s?%s goes back to %s', (pathname, search, next) => {
    Object.assign(at, { pathname, search })
    const { container } = render(<LoginForm />)
    expect(container.querySelector('input[name=next]')).toHaveValue(next)
    Object.assign(at, { pathname: '/login', search: '' })
  })
})
