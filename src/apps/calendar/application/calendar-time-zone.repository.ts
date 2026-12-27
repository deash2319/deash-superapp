/** Where the signed-in person's own time zone is kept, for the scheduled summaries. */
export type TimeZoneRepository = {
  save: (timeZone: string) => Promise<void>
}
