import type { SupabaseClient } from '@supabase/supabase-js'

/** One method call on a query, such as `{ method: 'eq', args: ['id', 'e1'] }`. */
export type FakeCall = { method: string; args: unknown[] }

export type FakeQuery = { schema: string; table: string; calls: FakeCall[] }

type FakeReply = { data?: unknown; error?: { message?: string; code?: string } | null }

/** What a query resolves to; a function can answer by the calls it saw (read or write). */
export type FakeAnswer = FakeReply | ((calls: FakeCall[]) => FakeReply)

/**
 * A stand-in Supabase client for the repository tests. It records every chained call and
 * answers from `answers`, keyed `schema.table`. It checks that a repository asks for the right
 * rows; the row-level security itself is tested in the database with pgTAP.
 */
export const createCalendarSupabaseFake = (answers: Record<string, FakeAnswer> = {}) => {
  const queries: FakeQuery[] = []

  const chain = (query: FakeQuery): unknown => {
    const proxy: unknown = new Proxy(
      {},
      {
        get: (_, property) => {
          if (property === 'then') {
            const answer = answers[`${query.schema}.${query.table}`]
            const reply = typeof answer === 'function' ? answer(query.calls) : (answer ?? {})
            const result = { data: reply.data ?? null, error: reply.error ?? null }
            return (resolve: (value: unknown) => unknown) => resolve(result)
          }
          return (...args: unknown[]) => {
            query.calls.push({ method: String(property), args })
            return proxy
          }
        },
      },
    )
    return proxy
  }

  const client = {
    schema: (schema: string) => ({
      from: (table: string) => {
        const query: FakeQuery = { schema, table, calls: [] }
        queries.push(query)
        return chain(query)
      },
    }),
  }

  return { client: client as unknown as SupabaseClient, queries }
}

/** Whether a query made a call named `method`. */
export const didCall = (query: FakeQuery | undefined, method: string) =>
  Boolean(query?.calls.some((call) => call.method === method))

/** The arguments of the first call named `method`, or undefined. */
export const argsOf = (query: FakeQuery | undefined, method: string) =>
  query?.calls.find((call) => call.method === method)?.args

/** Every `eq` filter on a query, as `{ column: value }`. */
export const eqFilters = (query: FakeQuery | undefined) =>
  Object.fromEntries(
    (query?.calls ?? [])
      .filter((call) => call.method === 'eq')
      .map((call) => [call.args[0], call.args[1]]),
  )
