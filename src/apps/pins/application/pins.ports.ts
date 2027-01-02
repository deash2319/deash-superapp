import type { Result } from '@/lib/result'
import type { Point } from '../domain/pins-point.entity'

/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

/** The time now, passed in so tests can hold it still. */
export type Clock = () => Date

export type FoundAddress = Point & { address: string; postalCode: string | null }

/** Where an address is, from a public map service. Down is expected, so a Result and not a throw. */
export type AddressFinder = (query: {
  country: string
  words: string
}) => Promise<Result<FoundAddress[], 'failed'>>

/** What an amount is worth in SGD cents at today's rate; null when no rate can be had. */
export type SgdConverter = (cents: number, currency: string) => Promise<number | null>

export type PinsServices = { findAddress: AddressFinder; toSgd: SgdConverter }
