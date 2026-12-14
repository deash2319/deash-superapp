import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PersonSwitch } from './person-switch'

const PEOPLE = [
  { id: 'me', label: 'You' },
  { id: 'ash', label: 'Ash' },
]

describe('PersonSwitch', () => {
  it('shows a button for each person, marking whose data is showing', () => {
    render(<PersonSwitch label="Whose tracker" people={PEOPLE} value="me" onChange={vi.fn()} />)
    const group = screen.getByRole('group', { name: 'Whose tracker' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'You' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Ash' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('says who was picked', () => {
    const onChange = vi.fn()
    render(<PersonSwitch label="Whose tracker" people={PEOPLE} value="me" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ash' }))
    expect(onChange).toHaveBeenCalledWith('ash')
  })

  it('hides when there is only one person to show', () => {
    render(
      <PersonSwitch
        label="Whose tracker"
        people={PEOPLE.slice(0, 1)}
        value="me"
        onChange={vi.fn()}
      />,
    )
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })
})
