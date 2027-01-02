'use server'

import { getSignedInFriends } from './fitness'
import { loadFriendFood } from './friend-card'

/**
 * My own card, exactly as a friend's app gets it, to show before inviting anyone. Null when signed
 * out.
 */
export const previewFriendCardAction = async () => {
  const app = await getSignedInFriends()
  return app ? app.previewCard(loadFriendFood) : null
}
