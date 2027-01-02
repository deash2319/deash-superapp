import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { isEmoji } from '../../domain/money-emoji.entity'
import { EMOJI_CHOICES, MoneyEmojiField } from './money-emoji-field.component'

const Field = () => {
  const [emoji, setEmoji] = useState('💃')
  return <MoneyEmojiField value={emoji} onChange={setEmoji} />
}

describe('MoneyEmojiField', () => {
  it('picks one from the grid, which then closes', async () => {
    const user = userEvent.setup()
    render(<Field />)
    await user.click(screen.getByRole('button', { name: 'Icon: 💃. Change' }))
    await user.click(screen.getByRole('button', { name: '🎓' }))
    expect(screen.getByRole('button', { name: 'Icon: 🎓. Change' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Icon' })).not.toBeInTheDocument()
  })

  it('takes any other emoji typed in, and ignores words', async () => {
    const user = userEvent.setup()
    render(<Field />)
    await user.click(screen.getByRole('button', { name: /Change/ }))
    await user.type(screen.getByLabelText('Another emoji'), 'ab')
    expect(screen.getByRole('group', { name: 'Icon' })).toBeInTheDocument()
    await user.click(screen.getByLabelText('Another emoji'))
    await user.paste('🦑')
    expect(screen.getByRole('button', { name: 'Icon: 🦑. Change' })).toBeInTheDocument()
  })

  it('offers only single emoji, each once', () => {
    expect(EMOJI_CHOICES.filter((each) => !isEmoji(each))).toEqual([])
    expect(new Set(EMOJI_CHOICES).size).toBe(EMOJI_CHOICES.length)
  })
})
