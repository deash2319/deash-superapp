import { describe, expect, it, vi } from 'vitest'
import type { MoneyCard } from '../domain/money-card.entity'
import { createMemoryCardReminderRepository } from './money-card-reminder.memory-repository'
import type { ReminderHousehold } from './money-card-reminder.repository'
import { sendCardReminders } from './money-send-card-reminders.use-case'

const card = (changes: Partial<MoneyCard> = {}): MoneyCard => ({
  id: 'card-1',
  ownerId: 'deon',
  name: 'Everyday',
  issuer: null,
  lastFour: null,
  rewardType: 'cashback',
  expiry: null,
  feeCheck: null,
  billCheckDay: 15,
  terms: { url: null, notes: null, checkedOn: null },
  notes: null,
  createdAt: new Date(2026, 0, 1),
  ...changes,
})

const household = (changes: Partial<ReminderHousehold> = {}): ReminderHousehold => ({
  id: 'h1',
  memberIds: ['deon', 'ash'],
  names: new Map([
    ['deon', 'Deon'],
    ['ash', 'Ash'],
  ]),
  cards: [card()],
  checks: [],
  ...changes,
})

// 9:00 AM on 15 March 2027 in Singapore.
const nineInSingapore = new Date('2027-03-15T01:00:00Z')

const setUp = (
  households: ReminderHousehold[] = [household()],
  timeZones = new Map<string, string>(),
) => {
  const { repository, sent } = createMemoryCardReminderRepository(households, timeZones)
  const notify = vi.fn(async () => ({ sent: 1, gone: 0, failed: 0 }))
  const onError = vi.fn()
  const send = sendCardReminders({
    reminders: repository,
    notify,
    defaultTimeZone: 'Asia/Singapore',
    onError,
  })
  return { repository, sent, notify, onError, send }
}

describe('sendCardReminders', () => {
  it('reminds both of you, each naming whose card it is', async () => {
    const { notify, send } = setUp()
    expect(await send(nineInSingapore)).toEqual({ people: 2, sent: 2, phones: 2, failed: 0 })
    expect(notify).toHaveBeenCalledWith(
      'deon',
      expect.objectContaining({ body: 'Your Everyday: check the March bill is paid.' }),
    )
    expect(notify).toHaveBeenCalledWith(
      'ash',
      expect.objectContaining({ body: "Deon's Everyday: check the March bill is paid." }),
    )
  })

  it('sends each reminder once, however often it runs that day', async () => {
    const { notify, send } = setUp()
    await send(nineInSingapore)
    await send(new Date('2027-03-15T01:30:00Z'))
    await send(new Date('2027-03-15T11:00:00Z'))
    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('sends nothing before 9 AM or from 9 PM', async () => {
    const { notify, send } = setUp()
    // 8:30 AM and 9:00 PM in Singapore.
    await send(new Date('2027-03-15T00:30:00Z'))
    await send(new Date('2027-03-15T13:00:00Z'))
    expect(notify).not.toHaveBeenCalled()
  })

  it('still sends when the 9 AM run was missed', async () => {
    const { notify, send } = setUp()
    // 3 PM in Singapore.
    await send(new Date('2027-03-15T07:00:00Z'))
    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('sends nothing once either of you ticked the check off, nor 3 days later', async () => {
    const ticked = household({
      checks: [
        {
          id: 't',
          cardId: 'card-1',
          kind: 'bill',
          period: '2027-03',
          doneBy: 'ash',
          doneAt: new Date(),
        },
      ],
    })
    const { notify, send } = setUp([ticked])
    await send(nineInSingapore)
    await send(new Date('2027-03-18T01:00:00Z'))
    expect(notify).not.toHaveBeenCalled()
  })

  it('brings it up again 3 days later when nobody did it', async () => {
    const { notify, send } = setUp()
    await send(nineInSingapore)
    await send(new Date('2027-03-18T01:00:00Z'))
    expect(notify).toHaveBeenCalledTimes(4)
    expect(notify).toHaveBeenLastCalledWith(
      'ash',
      expect.objectContaining({
        body: "Deon's Everyday: still to do: check the March bill is paid.",
      }),
    )
  })

  it('uses each person’s own time zone', async () => {
    // Ash is in London: 9 AM in Singapore is 1 AM there, still the 15th, but too early.
    const { notify, send } = setUp([household()], new Map([['ash', 'Europe/London']]))
    await send(nineInSingapore)
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith('deon', expect.anything())
    // 9 AM in London.
    await send(new Date('2027-03-15T09:00:00Z'))
    expect(notify).toHaveBeenCalledTimes(2)
    expect(notify).toHaveBeenLastCalledWith('ash', expect.anything())
  })

  it('reads no household while it is night on every clock', async () => {
    const { repository, notify, send } = setUp()
    const listHouseholds = vi.spyOn(repository, 'listHouseholds')
    await send(new Date('2027-03-15T16:00:00Z'))
    expect(listHouseholds).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })

  it('takes back the claims when a send fails, so a later run tries again', async () => {
    const { notify, onError, sent, send } = setUp([household({ memberIds: ['deon'] })])
    notify.mockRejectedValueOnce(new Error('push service down'))
    expect(await send(nineInSingapore)).toEqual({ people: 1, sent: 0, phones: 0, failed: 1 })
    expect(onError).toHaveBeenCalled()
    expect(sent()).toEqual([])
    expect(await send(new Date('2027-03-15T01:30:00Z'))).toMatchObject({ sent: 1 })
  })

  it('names someone with no name as your partner', async () => {
    const { notify, send } = setUp([household({ names: new Map() })])
    await send(nineInSingapore)
    expect(notify).toHaveBeenCalledWith(
      'ash',
      expect.objectContaining({ body: "Your partner's Everyday: check the March bill is paid." }),
    )
  })

  it('puts every check due that day in one notification', async () => {
    const both = household({
      cards: [
        card(),
        card({
          id: 'card-2',
          ownerId: 'ash',
          name: 'Travel',
          billCheckDay: null,
          feeCheck: { month: 3, day: 15 },
        }),
      ],
    })
    const { notify, sent, send } = setUp([both])
    await send(nineInSingapore)
    expect(notify).toHaveBeenCalledWith('deon', {
      title: '2 card checks for today',
      body: "Your Everyday: check the March bill is paid.\nAsh's Travel: ask the bank to waive the 2027 annual fee.",
      url: '/money/cards',
      tag: 'money-card-checks',
    })
    expect(sent()).toHaveLength(4)
  })
})
