import type { Result } from '@/lib/result'
import { hubLookChangeSchema, type HubLookChange, type HubPrefsError } from './hub-prefs.entity'
import type { HubPrefsRepository } from './hub-prefs.ports'

/** Keeps a change to how the person's hub looks: a style for one screen, the backdrop or effect. */
export const saveHubLook =
  ({ prefs }: { prefs: HubPrefsRepository }) =>
  async (change: HubLookChange): Promise<Result<null, HubPrefsError>> => {
    const parsed = hubLookChangeSchema.safeParse(change)
    if (!parsed.success || Object.keys(parsed.data).length === 0) {
      return { ok: false, error: 'invalid-input' }
    }
    await prefs.saveLook(parsed.data)
    return { ok: true, value: null }
  }
