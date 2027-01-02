import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { HubContextProvider } from '@/lib/hub-context/hub-context.provider'
import { renderNook } from '../nook-test-kit'
import { NookStoreContext } from './use-nook-store.hook'
import { possessive, useNookPartner } from './use-nook-people.hook'

const Name = () => <p>{useNookPartner()?.name ?? 'nobody'}</p>

it('has someone to look at in the sample', async () => {
  await renderNook(<Name />)
  expect(screen.getByText('Sam')).toBeInTheDocument()
})

it.each([
  [
    [
      { id: 'me', name: 'Deon' },
      { id: 'them', name: 'Ash' },
    ],
    'Ash',
  ],
  [
    [
      { id: 'me', name: 'Deon' },
      { id: 'them', name: '' },
    ],
    'Partner',
  ],
  [[{ id: 'me', name: 'Deon' }], 'nobody'],
])('names the other person in the household', (people, name) => {
  const members = people.map((person) => ({ ...person, colour: null, isYou: person.id === 'me' }))
  render(
    <HubContextProvider
      value={{ userId: 'me', householdId: 'h', members, themes: {}, accents: {} }}
    >
      <NookStoreContext.Provider value={{ data: { personId: 'me' } } as never}>
        <Name />
      </NookStoreContext.Provider>
    </HubContextProvider>,
  )
  expect(screen.getByText(name)).toBeInTheDocument()
})

it('makes a name own something', () => expect(possessive('Ash')).toBe('Ash’s'))
