import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingGuestStory } from './wedding-guest-story.component'

it('shows each moment in order, with its photo when there is one', () => {
  render(
    <WeddingGuestStory
      story={[
        {
          title: 'How we met',
          happenedOn: '2019-03-01',
          body: 'At SAICO.',
          photoPath: 'p.jpg',
          photoUrl: 'https://signed/p.jpg',
        },
        { title: 'The proposal', happenedOn: null, body: null, photoPath: null, photoUrl: null },
      ]}
    />,
  )
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
    'How we met',
    'The proposal',
  ])
  expect(screen.getByRole('img', { name: 'How we met' })).toHaveAttribute(
    'src',
    'https://signed/p.jpg',
  )
  expect(screen.getByText('1 March 2019')).toBeInTheDocument()
  expect(screen.getAllByRole('img')).toHaveLength(1)
})
