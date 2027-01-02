import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ListRow } from './list-row'

describe('ListRow', () => {
  it('makes the whole row one button with its title and subtitle', () => {
    render(
      <ListRow asChild title="Ramen" subtitle="2 Jan" trailing={<span>$42.00</span>}>
        <button type="button" />
      </ListRow>,
    )
    expect(screen.getByRole('button', { name: 'Ramen2 Jan$42.00' })).toBeInTheDocument()
  })

  it('shortens a long subtitle, unless all of it matters', () => {
    const { rerender } = render(<ListRow title="Ramen" subtitle="Ash owes $21.00" />)
    expect(screen.getByText('Ash owes $21.00')).toHaveClass('truncate')
    rerender(<ListRow title="Ramen" subtitle="Ash owes $21.00" isSubtitleWhole />)
    expect(screen.getByText('Ash owes $21.00')).not.toHaveClass('truncate')
  })
})
