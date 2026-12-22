import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { GuestPage } from '../../domain/wedding-guest-page.entity'
import { leave } from '../../server/wedding-guest.actions'
import { WeddingGuestHomeScreen } from './wedding-guest-home.screen'

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('../../server/wedding-guest.actions', () => ({
  answerRsvp: vi.fn(),
  requestSong: vi.fn(),
  withdrawSong: vi.fn(),
  leave: vi.fn(),
}))

const member = (id: string, name: string, attendsDinner = true, replyBy = '2027-03-31') => ({
  id,
  name,
  attendsChurch: true,
  attendsDinner,
  churchRsvp: 'waiting' as const,
  churchCheckBackOn: null,
  dinnerRsvp: 'waiting' as const,
  dinnerCheckBackOn: null,
  replyBy,
  answeredAt: null,
  answeredByName: null,
})

const live = (key: GuestPage['sections'][number]['key']) => ({
  key,
  status: 'live' as const,
  title: null,
  body: null,
  liveFrom: '2026-12-01T00:00:00Z',
})

/** What the sample test codes open (see wedding-test-guests.mocks.ts). */
const PAGES: Record<string, GuestPage> = {
  TestFamily1: {
    me: {
      id: 'ben',
      name: 'Uncle Ben Test',
      greeting: 'Hi Uncle Ben! (test greeting)',
      howWeKnow: 'You taught Deon to ride a bike. (test how-we-know)',
      lastVisitAt: null,
      lastAnswers: [],
    },
    group: [
      member('ben', 'Uncle Ben Test'),
      member('may', 'Auntie May Test'),
      member('leo', 'Leo Test'),
    ],
    songs: [],
    sections: [
      ...(['greeting', 'countdown', 'how_we_know', 'story', 'rsvp', 'songs'] as const).map(live),
      { ...live('dietary'), status: 'coming_soon', liveFrom: null },
    ],
    story: [],
    wedding: { date: '2027-11-27', replyBy: '2027-03-31', today: '2026-12-20' },
  },
}
PAGES.TestClose1 = {
  ...PAGES.TestFamily1!,
  me: { ...PAGES.TestFamily1!.me, id: 'sam', name: 'Sam Test', greeting: 'Sam!!' },
  group: [member('sam', 'Sam Test'), member('jo', 'Jo Test')],
}
PAGES.TestFriend1 = {
  ...PAGES.TestFamily1!,
  me: { ...PAGES.TestFamily1!.me, id: 'kit', name: 'Kit Test', greeting: 'Hi Kit!' },
  group: [member('kit', 'Kit Test', false)],
}

const pageFor = async (code: string) => PAGES[code] as GuestPage

beforeEach(() => vi.clearAllMocks())

it('TestFamily1 sees their greeting, the countdown and the whole family to answer for', async () => {
  render(<WeddingGuestHomeScreen page={await pageFor('TestFamily1')} />)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Hi Uncle Ben! (test greeting)',
  )
  expect(screen.getByText('27 November 2027 · 342 days to go')).toBeInTheDocument()
  expect(screen.getByText('You taught Deon to ride a bike. (test how-we-know)')).toBeInTheDocument()
  const rsvp = within(screen.getByRole('region', { name: 'Your RSVP' }))
  expect(rsvp.getByText('Please reply by 31 March 2027.')).toBeInTheDocument()
  expect(rsvp.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
    'Uncle Ben Test(you)',
    'Auntie May Test',
    'Leo Test',
  ])
  expect(screen.getByRole('region', { name: 'Dietary needs' })).toHaveTextContent(
    'Check back later',
  )
  expect(screen.queryByRole('region', { name: 'Wishes and advice' })).not.toBeInTheDocument()
})

it('TestClose1 sees Jo, not the family', async () => {
  render(<WeddingGuestHomeScreen page={await pageFor('TestClose1')} />)
  const rsvp = within(screen.getByRole('region', { name: 'Your RSVP' }))
  expect(rsvp.getByText('Jo Test')).toBeInTheDocument()
  expect(rsvp.queryByText(/Uncle Ben/)).not.toBeInTheDocument()
})

it('TestFriend1 sees church only and no dinner', async () => {
  render(<WeddingGuestHomeScreen page={await pageFor('TestFriend1')} />)
  expect(screen.getByText('⛪ Church ceremony')).toBeInTheDocument()
  expect(screen.queryByText('🍽 Dinner')).not.toBeInTheDocument()
})

it('asks me to reply by my own date when I was invited later', async () => {
  const page = await pageFor('TestClose1')
  render(
    <WeddingGuestHomeScreen
      page={{
        ...page,
        group: page.group.map((each) =>
          each.id === page.me.id ? { ...each, replyBy: '2027-04-14' } : each,
        ),
      }}
    />,
  )
  expect(screen.getByText('Please reply by 14 April 2027.')).toBeInTheDocument()
})

it('leaves when it isn’t them', async () => {
  vi.mocked(leave).mockResolvedValue(undefined)
  render(<WeddingGuestHomeScreen page={await pageFor('TestFriend1')} />)
  fireEvent.click(screen.getByRole('button', { name: 'Not you? Leave' }))
  await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled())
})
