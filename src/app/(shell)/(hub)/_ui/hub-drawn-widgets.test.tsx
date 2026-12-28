import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { drawWidgets } from './hub-drawn-widgets'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

const widget = (id: string, extra: Partial<HubWidget> = {}): HubWidget => ({
  id,
  name: id,
  description: '',
  group: 'numbers',
  sizes: ['small'],
  Body: () => <p>{id} body</p>,
  ...extra,
})

it('draws only the widgets on the page, with their settings when they have some', () => {
  const drawn = drawWidgets(
    [{ id: 'a.one', size: 'small' }],
    [widget('a.one', { Settings: () => <p>pick one</p> }), widget('b.two')],
  )
  expect(Object.keys(drawn)).toEqual(['a.one'])
  render(
    <>
      {drawn['a.one']?.body}
      {drawn['a.one']?.settings}
    </>,
  )
  expect(screen.getByText('a.one body')).toBeInTheDocument()
  expect(screen.getByText('pick one')).toBeInTheDocument()
})
