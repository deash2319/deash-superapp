/**
 * Which events the signed-in person has acknowledged in the "new since you were last here"
 * sheet. Each person keeps their own list, so the repository is built for one person.
 */
export type SeenRepository = {
  listSeenEventIds: () => Promise<string[]>
  /** Marks events as seen; ones already seen are left as they are. */
  markSeen: (eventIds: readonly string[]) => Promise<void>
}
