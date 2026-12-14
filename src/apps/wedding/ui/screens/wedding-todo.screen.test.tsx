import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingTodoScreen } from './wedding-todo.screen'

it('shows its title', () => {
  render(<WeddingTodoScreen />)
  expect(screen.getByRole('heading', { level: 1, name: 'To-do' })).toBeInTheDocument()
})
