import { describe, expect, it } from 'vitest'
import { testFriendRepositories, testNow } from './money-friend.fixture'
import { saveFriendGroup, type FriendGroupDraft } from './money-save-friend-group.use-case'

const draft = (overrides: Partial<FriendGroupDraft> = {}): FriendGroupDraft => ({
  id: 'crew',
  isNew: true,
  name: ' Dance  crew ',
  icon: '💃',
  friendIds: ['mei', 'jun'],
  newFriends: [],
  ...overrides,
})

const setup = () => {
  const { friends } = testFriendRepositories()
  return {
    friends,
    save: saveFriendGroup({ friends, now: () => testNow }),
  }
}

describe('saveFriendGroup', () => {
  it('adds a group, then changes who is in it', async () => {
    const { friends, save } = setup()
    expect((await save(draft())).ok).toBe(true)
    expect(await friends.listGroups()).toMatchObject([
      { name: 'Dance crew', icon: '💃', friendIds: ['mei', 'jun'] },
    ])
    await save(draft({ isNew: false, icon: '🎓', friendIds: ['jun'] }))
    expect(await friends.listGroups()).toMatchObject([{ icon: '🎓', friendIds: ['jun'] }])
  })

  it('saves a friend typed while editing it', async () => {
    const { friends, save } = setup()
    await save(draft({ friendIds: ['mei', 'kai'], newFriends: [{ id: 'kai', name: 'Kai' }] }))
    expect((await friends.listFriends()).map(({ name }) => name)).toContain('Kai')
    expect((await friends.listGroups())[0]?.friendIds).toEqual(['mei', 'kai'])
  })

  it('keeps a removed friend in it, who the form does not show', async () => {
    const { friends, save } = setup()
    await save(draft())
    const [mei] = await friends.listFriends()
    if (!mei) throw new Error('no friend')
    await friends.saveFriend({ ...mei, isRemoved: true })
    await save(draft({ isNew: false, friendIds: ['jun'] }))
    expect((await friends.listGroups())[0]?.friendIds).toEqual(['jun', 'mei'])
  })

  it('refuses no name, no icon, words for an icon, and people it does not know', async () => {
    const { save } = setup()
    const invalid = { ok: false, error: 'invalid-input' }
    expect(await save(draft({ name: '' }))).toEqual(invalid)
    expect(await save(draft({ icon: '' }))).toEqual(invalid)
    expect(await save(draft({ icon: 'dance' }))).toEqual(invalid)
    expect(await save(draft({ friendIds: ['nobody'] }))).toEqual(invalid)
    expect(await save(draft({ isNew: false }))).toEqual({ ok: false, error: 'not-found' })
  })
})
