import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { HubAddWidget } from './hub-add-widget.component'
import type { WidgetInfo } from './hub-layout'

const widgets: WidgetInfo[] = [
  {
    id: 'macros.link',
    name: 'Macros',
    description: 'Opens Macros',
    group: 'apps',
    sizes: ['small'],
  },
  { id: 'hub.ask', name: 'Ask', description: 'Opens Ask', group: 'utilities', sizes: ['full'] },
]

it('lists widgets by kind and adds the one tapped', async () => {
  const onAdd = vi.fn()
  render(<HubAddWidget widgets={widgets} used={['hub.ask']} onAdd={onAdd} />)
  await userEvent.click(screen.getByRole('button', { name: 'Add widget' }))
  expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual([
    'Tools',
    'Links to apps',
  ])
  expect(screen.getByRole('button', { name: /^Ask.*Added/ })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: /^Macros/ }))
  expect(onAdd).toHaveBeenCalledWith(widgets[0])
})
