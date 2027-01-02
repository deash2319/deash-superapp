import { act, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { HubContext } from '@/lib/hub-context/hub-context.entity'
import { HubContextProvider } from '@/lib/hub-context/hub-context.provider'
import { useMoneyColours } from '../hooks/use-money-colours.hook'
import { MoneyColours } from './money-colours.component'

const Pick = () => {
  const { choose } = useMoneyColours()
  return <button onClick={() => choose({ record: 'sky' })}>pick</button>
}

it('marks the part on screen and its colour, for the theme to read, and none when none is picked', () => {
  const hub: HubContext = {
    userId: 'colours-test',
    householdId: 'h1',
    members: [],
    themes: {},
    accents: { money: { record: 'rust' } },
  }
  const draw = (part: 'mine' | 'record') => (
    <HubContextProvider value={hub}>
      <MoneyColours part={part} save={async (changes) => ({ ok: true, value: changes })}>
        <Pick />
      </MoneyColours>
    </HubContextProvider>
  )
  const { container, rerender } = render(draw('record'))
  const mark = () => container.querySelector('[data-money-part]')
  expect(mark()).toHaveAttribute('data-money-part', 'record')
  expect(mark()).toHaveAttribute('data-money-colour', 'rust')
  act(() => screen.getByText('pick').click())
  expect(mark()).toHaveAttribute('data-money-colour', 'sky')
  rerender(draw('mine'))
  expect(mark()).toHaveAttribute('data-money-part', 'mine')
  expect(mark()).not.toHaveAttribute('data-money-colour')
})
