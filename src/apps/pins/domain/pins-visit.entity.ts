/** One time we went. Both of us share it; each rates it alone. */
export type Visit = {
  id: string
  placeId: string
  /** `YYYY-MM-DD`. */
  visitedOn: string
  /** Both of us together, in SGD. */
  spentCents: number | null
  line: string | null
  reorder: string | null
  avoid: string | null
  planId: string | null
  addedBy: string | null
  addedAt: string
}

export type VisitPhoto = { id: string; visitId: string; path: string; position: number }
export type ShownVisitPhoto = VisitPhoto & { src: string | null }

/** Half stars: 7 is three and a half. */
export type Rating = { id: string; ownerId: string; visitId: string; halfStars: number }

/** "I want to go here", from one of us. */
export type Want = { id: string; ownerId: string; placeId: string }

/** A date or visit planned from Places; the event itself is Calendar's. */
export type Plan = {
  id: string
  placeId: string
  eventId: string
  startsAt: string
  kind: 'date' | 'visit'
}
