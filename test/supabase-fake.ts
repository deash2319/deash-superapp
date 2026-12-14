import type { SupabaseClient } from '@supabase/supabase-js'

/** One method call on a query, such as `{ method: 'eq', args: ['id', 'b1'] }`. */
export type FakeCall = { method: string; args: unknown[] }

export type FakeQuery = { schema: string; table: string; calls: FakeCall[] }

type FakeReply = { data?: unknown; error?: { message: string } | null }

/** What a query or storage call resolves to; a function can answer by the calls it saw. */
export type FakeAnswer = FakeReply | ((calls: FakeCall[]) => FakeReply)

const settle = (answer: FakeAnswer | undefined, calls: FakeCall[]) => {
  const reply = typeof answer === 'function' ? answer(calls) : (answer ?? {})
  return { data: reply.data ?? null, error: reply.error ?? null }
}

/**
 * A stand-in Supabase client for repository tests. It records every chained call and answers
 * from `answers`, keyed `schema.table` for queries and `storage:bucket.method` for files.
 * It checks that a repository asks for the right rows; RLS itself is tested with pgTAP.
 */
export const createSupabaseFake = (answers: Record<string, FakeAnswer> = {}) => {
  const queries: FakeQuery[] = []
  const storage: FakeQuery[] = []

  const chain = (query: FakeQuery): unknown => {
    const proxy: unknown = new Proxy(
      {},
      {
        get: (_, property) => {
          if (property === 'then') {
            const result = settle(answers[`${query.schema}.${query.table}`], query.calls)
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

  const fromSchema = (schema: string) => ({
    from: (table: string) => {
      const query = { schema, table, calls: [] }
      queries.push(query)
      return chain(query)
    },
  })

  const client = {
    schema: fromSchema,
    storage: {
      from: (bucket: string) =>
        new Proxy(
          {},
          {
            get:
              (_, method) =>
              async (...args: unknown[]) => {
                const calls = [{ method: String(method), args }]
                storage.push({ schema: 'storage', table: bucket, calls })
                return settle(answers[`storage:${bucket}.${String(method)}`], calls)
              },
          },
        ),
    },
  }

  return { client: client as unknown as SupabaseClient, queries, storage }
}

/** The arguments of the first call named `method`, or undefined. */
export const argsOf = (query: FakeQuery | undefined, method: string) =>
  query?.calls.find((call) => call.method === method)?.args
