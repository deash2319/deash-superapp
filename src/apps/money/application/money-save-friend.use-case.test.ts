import { describe, expect, it } from 'vitest'
import { testFriendRepositories, testNow } from './money-friend.fixture'
import { saveFriend } from './money-save-friend.use-case'

const setup = () => {
  const { friends } = testFriendRepositories()
  const find = async (id: string) => (await friends.listFriends()).find((each) => each.id === id)
  return {
    friends,
    find,
    save: saveFriend({ friends, now: () => testNow }),
  }
}

describe('saveFriend', () => {
  it('adds a friend in the next colour, also one with a name that is taken', async () => {
    const { save, find } = setup()
    const draft = { id: 'mei2', isNew: true, name: '  mei ', paynowName: null }
    expect((await save(draft)).ok).toBe(true)
    expect(await find('mei2')).toMatchObject({ name: 'mei', colour: 2, paynowName: null })
  })

  it('renames one everywhere, and keeps their PayNow name', async () => {
    const { save, find } = setup()
    await save({ id: 'mei', isNew: false, name: 'Mei Lin', paynowName: 'TAN MEI LIN' })
    expect(await find('mei')).toMatchObject({
      name: 'Mei Lin',
      paynowName: 'TAN MEI LIN',
      colour: 0,
    })
  })

  it('refuses no name, one too long, and a friend that is gone', async () => {
    const { save } = setup()
    const invalid = { ok: false, error: 'invalid-input' }
    const edit = { id: 'mei', isNew: false, paynowName: null }
    expect(await save({ ...edit, name: ' ' })).toEqual(invalid)
    expect(await save({ ...edit, name: 'x'.repeat(41) })).toEqual(invalid)
    expect(await save({ ...edit, name: 'Mei', paynowName: 'x'.repeat(101) })).toEqual(invalid)
    expect(await save({ ...edit, id: 'gone', name: 'Mei' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
