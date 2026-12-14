import { isSharedBadge, type Badge } from '../domain/calendar-badge.entity'
import { MEMBER_BADGE_COLOURS, SHARED_BADGE } from '../domain/calendar.constants'
import type { BadgeRepository } from './calendar-badge.repository'
import type { Member, MemberRepository } from './calendar-member.repository'
import type { NewId } from './calendar.ports'

type SetUpBadgesDeps = { badges: BadgeRepository; members: MemberRepository; newId: NewId }

/** Badge names are short and lower case, like the old app's "ash" and "deon". */
const badgeName = (member: Member) => member.name.trim().toLowerCase().slice(0, 20) || 'me'

/**
 * Makes sure every household member has a badge, and the household has its shared one, so a
 * new household can add events straight away. Running it again adds only what is missing.
 * @returns the badges it added
 */
export const setUpBadges =
  ({ badges, members, newId }: SetUpBadgesDeps) =>
  async (): Promise<Badge[]> => {
    const [existing, people] = await Promise.all([badges.listLive(), members.listMembers()])
    const nextPosition = existing.reduce((last, badge) => Math.max(last, badge.position), -1) + 1
    const memberBadgeCount = existing.filter((badge) => !isSharedBadge(badge)).length

    const forMembers: Badge[] = people
      .filter((person) => !existing.some((badge) => badge.memberId === person.id))
      .map((person, index) => ({
        id: newId(),
        memberId: person.id,
        name: badgeName(person),
        colour:
          MEMBER_BADGE_COLOURS[(memberBadgeCount + index) % MEMBER_BADGE_COLOURS.length] ??
          SHARED_BADGE.colour,
        position: nextPosition + index,
      }))
    const shared: Badge[] = existing.some(isSharedBadge)
      ? []
      : [
          {
            id: newId(),
            memberId: null,
            ...SHARED_BADGE,
            position: nextPosition + forMembers.length,
          },
        ]

    const added = [...forMembers, ...shared]
    for (const badge of added) await badges.add(badge)
    return added
  }
