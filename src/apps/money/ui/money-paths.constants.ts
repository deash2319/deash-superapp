/** Where Money's pages are. In one place, as links to them are all over Money. */
export const MONEY_PATHS = {
  record: '/money/record',
  settle: '/money/record/settle',
  friends: '/money/record/friends',
  groups: '/money/record/friends/groups',
  friend: (id: string) => `/money/record/friends/${id}`,
  scan: '/money/scan',
  /** A saved receipt, to change it. */
  savedScan: (id: string) => `/money/scan/${id}`,
} as const
