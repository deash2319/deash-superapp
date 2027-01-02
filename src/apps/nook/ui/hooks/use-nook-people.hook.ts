import { useHubContext } from '@/lib/hub-context/hub-context.provider'
import { MOCK_OTHER_ID, MOCK_OTHER_NAME, MOCK_PERSON_ID } from '../../server/nook.container'
import { useNookStore } from './use-nook-store.hook'

/** The other person in the household, as the tab and headings name them; null when there is none. */
export const useNookPartner = (): { id: string; name: string } | null => {
  const hub = useHubContext()
  const { data } = useNookStore()
  if (data.personId === MOCK_PERSON_ID) return { id: MOCK_OTHER_ID, name: MOCK_OTHER_NAME }
  const other = hub?.members.find((member) => member.id !== data.personId)
  return other ? { id: other.id, name: other.name || 'Partner' } : null
}

/** "Ash’s", and "James’s". */
export const possessive = (name: string) => `${name}’s`
