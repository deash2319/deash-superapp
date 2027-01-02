import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ConsentCard } from './consent-card'

vi.mock('./connector.actions', () => ({ answerConsentAction: vi.fn() }))

it('says who asks, as whom, and what it cannot do', () => {
  render(
    <ConsentCard
      request={{ kind: 'ask', id: 'a', clientName: 'Claude', email: 'me@test.local' }}
    />,
  )
  expect(screen.getByRole('heading')).toHaveTextContent('Let Claude use Places?')
  expect(screen.getByText('Signed in as me@test.local')).toBeVisible()
  expect(screen.getByText('It cannot delete anything.')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Allow' })).toHaveValue('allow')
  expect(screen.getByRole('button', { name: 'Don’t allow' })).toHaveValue('refuse')
})

it('has nothing to press when the request is not good', () => {
  render(<ConsentCard request={{ kind: 'refused' }} />)
  expect(screen.getByRole('heading')).toHaveTextContent('This link no longer works')
  expect(screen.queryByRole('button')).toBeNull()
})
