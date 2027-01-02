/**
 * Test-only stand-in for the Supabase client, holding tables in memory. It answers the few
 * query-builder calls the Money Supabase repositories make (select, insert, update, eq, is, in,
 * order, range, maybeSingle), so their tests can check real reads and writes without a
 * database. It has no `delete`, like the database role (ADR-0003): a hard delete would throw.
 * Row-level security is not imitated; pgTAP tests in `supabase/tests/money` cover that.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, unknown>
type Op = 'select' | 'insert' | 'update'
type FakeError = { message: string; code: string }

/** What a column holds when an insert leaves it out, for the ones only a function ever fills in. */
const DEFAULTS: Record<string, Row> = {
  'money.shared_expenses': {
    settled_by: null,
    scan_id: null,
    category_set_by: null,
    sort_tries: null,
    original_currency: null,
    original_amount: null,
    original_rate: null,
    is_estimate: false,
  },
}

/** PostgREST's default cap on rows per request, which the repositories page around. */
export const FAKE_MAX_ROWS = 1000

export const createFakeSupabase = (seed: Record<string, Row[]> = {}) => {
  const tables = new Map<string, Row[]>(
    Object.entries(seed).map(([name, rows]) => [name, rows.map((row) => ({ ...row }))]),
  )
  const failures = new Map<string, FakeError>()
  const functions = new Map<string, (values: Row) => unknown>()
  const tableOf = (name: string) => {
    if (!tables.has(name)) tables.set(name, [])
    return tables.get(name) as Row[]
  }

  const query = (name: string) => {
    let op: Op = 'select'
    let values: Row | Row[] = {}
    let returning = false
    let single = false
    let order: string | null = null
    let range: [number, number] | null = null
    const filters: ((row: Row) => boolean)[] = []

    const run = (): { data: unknown; error: FakeError | null } => {
      const failure = failures.get(`${op} ${name}`)
      if (failure) {
        failures.delete(`${op} ${name}`)
        return { data: null, error: failure }
      }
      const rows = tableOf(name)
      if (op === 'insert') {
        // Like the real tables, which fill in an id and `is_deleted` when an insert leaves them out.
        const added = (Array.isArray(values) ? values : [values]).map((row): Row => ({
          id: crypto.randomUUID(),
          is_deleted: false,
          ...DEFAULTS[name],
          ...row,
        }))
        if (added.some((row) => rows.some((existing) => existing.id === row.id))) {
          return { data: null, error: { message: 'duplicate key', code: '23505' } }
        }
        rows.push(...added)
        return { data: returning ? added : null, error: null }
      }
      const matched = rows.filter((row) => filters.every((keep) => keep(row)))
      if (op === 'update') {
        matched.forEach((row) => Object.assign(row, values))
        return { data: returning ? matched.map((row) => ({ ...row })) : null, error: null }
      }
      const sorted = order
        ? [...matched].sort((a, b) =>
            String(a[order as string]).localeCompare(String(b[order as string])),
          )
        : matched
      const page = range ? sorted.slice(range[0], range[1] + 1) : sorted
      const capped = page.slice(0, FAKE_MAX_ROWS).map((row) => ({ ...row }))
      if (single) {
        if (capped.length > 1)
          return { data: null, error: { message: 'many rows', code: 'PGRST116' } }
        return { data: capped[0] ?? null, error: null }
      }
      return { data: capped, error: null }
    }

    const builder = {
      select: () => {
        if (op !== 'select') returning = true
        return builder
      },
      insert: (rows: Row | Row[]) => {
        op = 'insert'
        values = rows
        return builder
      },
      update: (changes: Row) => {
        op = 'update'
        values = changes
        return builder
      },
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value)
        return builder
      },
      is: (column: string, value: null) => {
        filters.push((row) => (row[column] ?? null) === value)
        return builder
      },
      not: (column: string, operator: 'is', value: null) => {
        filters.push((row) => (row[column] ?? null) !== value)
        return builder
      },
      in: (column: string, list: readonly unknown[]) => {
        filters.push((row) => list.includes(row[column]))
        return builder
      },
      order: (column: string) => {
        order = column
        return builder
      },
      range: (from: number, to: number) => {
        range = [from, to]
        return builder
      },
      maybeSingle: () => {
        single = true
        return builder
      },
      then: <T>(resolve: (value: ReturnType<typeof run>) => T, reject?: (reason: unknown) => T) =>
        Promise.resolve().then(run).then(resolve, reject),
    }
    return builder
  }

  const client = {
    schema: (schema: string) => ({
      from: (table: string) => query(`${schema}.${table}`),
      rpc: async (name: string, values: Row) => {
        const answer = functions.get(`${schema}.${name}`)
        return answer
          ? { data: answer(values), error: null }
          : { data: null, error: { message: `no function ${schema}.${name}`, code: 'PGRST202' } }
      },
    }),
  }

  return {
    client: client as unknown as SupabaseClient,
    /** The rows of `schema.table`, deleted ones included. */
    rows: (name: string) => tableOf(name),
    /** Answers calls to the database function `schema.name`; without this they fail. */
    onCall: (name: string, answer: (values: Row) => unknown) => {
      functions.set(name, answer)
    },
    /** Makes the next `op` on `schema.table` answer with a database error. */
    failNext: (op: Op, name: string, error: FakeError = { message: 'boom', code: 'XX000' }) => {
      failures.set(`${op} ${name}`, error)
    },
  }
}
