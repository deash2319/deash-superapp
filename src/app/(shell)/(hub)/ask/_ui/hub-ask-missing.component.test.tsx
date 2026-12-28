import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HubAskMissing } from './hub-ask-missing.component'

describe('HubAskMissing', () => {
  it('offers a new chat or the list of past chats', () => {
    render(<HubAskMissing />)

    expect(screen.getByRole('heading', { name: "This chat isn't here" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New chat' })).toHaveAttribute('href', '/ask')
    expect(screen.getByRole('link', { name: 'Past chats' })).toHaveAttribute('href', '/ask/history')
  })
})
