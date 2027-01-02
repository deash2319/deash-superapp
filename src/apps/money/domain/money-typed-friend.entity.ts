import { nextFriendColour, type Friend } from './money-friend.entity'
import { cleanText } from './money-text.entity'
import { MAX_NAME_LENGTH } from './money.constants'

/** A friend typed straight onto a bill or into a group. The form makes the id. */
export type TypedFriend = { id: string; name: string }

/**
 * The friends to save for typed names, each in a colour few others have. One that is saved
 * already, as the form was sent twice, is left alone. Null when a name can't be used.
 */
export const friendsFromTyped = (
  typed: readonly TypedFriend[],
  known: readonly Friend[],
  createdAt: Date,
): Friend[] | null => {
  const added: Friend[] = []
  for (const { id, name: typedName } of typed) {
    const everyone = [...known, ...added]
    if (everyone.some((friend) => friend.id === id)) continue
    const name = cleanText(typedName, MAX_NAME_LENGTH)
    if (name === null) return null
    const colour = nextFriendColour(everyone.filter(({ isRemoved }) => !isRemoved))
    added.push({ id, name, colour, paynowName: null, isRemoved: false, createdAt })
  }
  return added
}
