/** Where Money's pages are. In one place, as links to them are all over Money. */
export const MONEY_PATHS = {
  us: '/money/us',
  friends: '/money/us/friends',
  groups: '/money/us/friends/groups',
  friend: (id: string) => `/money/us/friends/${id}`,
} as const
