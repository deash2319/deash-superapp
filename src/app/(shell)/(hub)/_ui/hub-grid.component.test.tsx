import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { HubGrid, HubGridWait } from './hub-grid.component'

const widget = (id: string, name: string, isStatic = true): HubWidget => ({
  id,
  name,
  description: name,
  group: 'numbers',
  sizes: ['small', 'full'],
  isStatic,
  Body: () => <p>{name}</p>,
})

describe('HubGrid', () => {
  it('draws the widgets in order, at their size, and skips unknown ones', () => {
    render(
      <HubGrid
        placements={[
          { id: 'b.two', size: 'full' },
          { id: 'gone.one', size: 'small' },
          { id: 'a.one', size: 'small', isLaptopOnly: true },
        ]}
        widgets={[widget('a.one', 'First'), widget('b.two', 'Second')]}
      />,
    )
    const items = within(screen.getByRole('list', { name: 'Widgets' })).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['Second', 'First'])
    expect(items[0]).toHaveClass('lg:col-span-12')
    expect(items[1]).toHaveClass('hidden', 'lg:block')
  })

  it('only holds the place of a widget that has something to read', () => {
    render(
      <HubGrid
        placements={[{ id: 'a.one', size: 'small' }]}
        widgets={[widget('a.one', 'Calories left', false)]}
      />,
    )
    expect(screen.getByRole('status', { name: 'Loading Calories left' })).toBeInTheDocument()
    expect(screen.queryByText('Calories left')).not.toBeInTheDocument()
  })
})

describe('HubGridWait', () => {
  it('holds the place of someone’s own page', () => {
    render(<HubGridWait />)
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0)
  })
})
