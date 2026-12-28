import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { HubGrid } from './hub-grid.component'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

const widget = (id: string, text: string): HubWidget => ({
  id,
  name: text,
  description: text,
  group: 'numbers',
  sizes: ['small', 'full'],
  Body: () => <p>{text}</p>,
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
    expect(items[0]).toHaveAttribute('data-size', 'full')
    expect(items[0]).toHaveClass('lg:col-span-12')
    expect(items[1]).toHaveClass('hidden', 'lg:block')
  })
})
