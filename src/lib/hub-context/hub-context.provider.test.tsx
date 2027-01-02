import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HubContextProvider, useHubContext } from './hub-context.provider'

const Names = () => {
  const hub = useHubContext()
  return <p>{hub ? hub.members.map((member) => member.name).join(' and ') : 'nobody'}</p>
}

describe('HubContextProvider', () => {
  it('hands the hub context to the screens inside it', () => {
    render(
      <HubContextProvider
        value={{
          userId: 'me',
          householdId: 'h1',
          members: [
            { id: 'me', name: 'Deon', colour: null, isYou: true },
            { id: 'them', name: 'Ash', colour: null, isYou: false },
          ],
          themes: {},
          accents: {},
        }}
      >
        <Names />
      </HubContextProvider>,
    )
    expect(screen.getByText('Deon and Ash')).toBeInTheDocument()
  })

  it('is null outside the provider or when nothing was read', () => {
    render(
      <HubContextProvider value={null}>
        <Names />
      </HubContextProvider>,
    )
    expect(screen.getByText('nobody')).toBeInTheDocument()
  })
})
