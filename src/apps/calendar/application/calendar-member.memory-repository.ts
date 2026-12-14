import type { Member, MemberRepository } from './calendar-member.repository'

/** Household members held in memory, for tests and the sample data. */
export const createMemoryMemberRepository = (
  members: readonly Member[] = [],
): MemberRepository => ({
  listMembers: async () => [...members],
})
