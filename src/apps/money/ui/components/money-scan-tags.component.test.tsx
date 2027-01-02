import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { testScan } from '../../domain/money-scan.fixture'
import { readScan, scanFormOf } from '../../domain/money-scan-form.entity'
import type { BillPerson } from '../hooks/use-money-bill-people.hook'
import { MoneyScanTags, shareWords } from './money-scan-tags.component'

const person = (id: string, name: string, colour: number | null, isMe = false): BillPerson => ({
  kind: colour === null ? 'member' : 'friend',
  id,
  name,
  fullName: name,
  colour,
  isMe,
})
const people = [
  person('me', 'You', null, true),
  person('ash', 'Ash', null),
  person('mei', 'Mei', 0),
  person('jun', 'Jun', 1),
  person('kai', 'Kai', 2),
]
const form = scanFormOf(testScan())

describe('MoneyScanTags', () => {
  it('shows what each person had, and takes someone off an item', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const reading = readScan(form, ['me', 'ash'])
    render(<MoneyScanTags form={form} onChange={onChange} people={people} reading={reading} />)
    const had = within(screen.getByRole('region', { name: 'What each person had' }))
    expect(had.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      expect.stringContaining('Your share$23.38'),
      expect.stringContaining('Ash owes you$14.39'),
      expect.stringContaining('Mei owes you$23.38'),
      expect.stringContaining('Jun owes you$28.78'),
    ])
    expect(had.getByText('$89.93')).toBeInTheDocument()

    const beer = within(screen.getByRole('group', { name: 'Who had Beer' }))
    expect(beer.queryByRole('button', { name: 'Kai' })).not.toBeInTheDocument()
    expect(beer.getByRole('button', { name: 'Jun' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(beer.getByRole('button', { name: 'You' }))
    expect(onChange.mock.calls[0]?.[0].lines[2].had).toEqual(['jun', 'me'])
  })

  it('says what is missing in place of the shares', () => {
    const nobody = { ...form, lines: form.lines.map((line) => ({ ...line, had: [] })) }
    const reading = readScan(nobody, ['me', 'ash'])
    render(<MoneyScanTags form={nobody} onChange={vi.fn()} people={people} reading={reading} />)
    expect(screen.getByRole('status')).toHaveTextContent('Tap who had Steamboat set.')
  })
})

describe('shareWords', () => {
  const [me, ash, mei, jun] = people as [BillPerson, BillPerson, BillPerson, BillPerson]
  it('says what a share means, whoever paid', () => {
    expect(shareWords(me, me)).toBe('Your share')
    expect(shareWords(mei, me)).toBe('Mei owes you')
    expect(shareWords(me, ash)).toBe('You owe Ash')
    expect(shareWords(mei, ash)).toBe('Mei owes Ash')
    expect(shareWords(mei, mei)).toBe('Mei’s share')
    expect(shareWords(jun, mei)).toBe('Jun pays Mei directly')
  })
})
