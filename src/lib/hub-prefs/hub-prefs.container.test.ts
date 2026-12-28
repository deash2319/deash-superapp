import { describe, expect, it } from 'vitest'
import { createHubPrefsContainer } from './hub-prefs.container'
import { DEFAULT_HUB_PREFS } from './hub-prefs.entity'
import { createMemoryHubPrefsRepository } from './hub-prefs.memory-repository'

const setup = () => createHubPrefsContainer(createMemoryHubPrefsRepository({ userId: 'u1' }).prefs)

describe('hub prefs use cases', () => {
  it('starts everyone on the original page', async () => {
    expect(await setup().load()).toEqual(DEFAULT_HUB_PREFS)
  })

  it('keeps a change to the look', async () => {
    const app = setup()
    expect(await app.saveLook({ laptopStyle: 'glass' })).toEqual({ ok: true, value: null })
    expect((await app.load()).look.laptopStyle).toBe('glass')
  })

  it('refuses an empty change and values it does not know', async () => {
    const app = setup()
    expect(await app.saveLook({})).toEqual({ ok: false, error: 'invalid-input' })
    expect(await app.saveLook({ backdrop: 'moon' as never })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await app.load()).toEqual(DEFAULT_HUB_PREFS)
  })
})
