/** A person in the household, as the calendar needs them: to give them a badge. */
export type Member = { id: string; name: string }

/** Reads the household's members; the calendar never changes them. */
export type MemberRepository = {
  listMembers: () => Promise<Member[]>
}
