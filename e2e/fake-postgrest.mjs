// A small in-memory stand-in for Supabase's database API (PostgREST), for end-to-end tests.
// It understands what the apps' repositories send: select with eq/in/is filters, order and
// limit; insert; and update. It ignores row-level security: everyone sees every row.
import { randomUUID } from 'node:crypto'

/** Rows per `schema.table`. Tests start from `seed` and add to it as the app saves. */
const createTables = (seed) => new Map(Object.entries(seed).map(([key, rows]) => [key, [...rows]]))

const unquote = (value) => value.replace(/^"(.*)"$/, '$1')

/** Turns `household_id=eq.h1` style parameters into a row test. */
const matcher = (params) => {
  const tests = []
  for (const [column, condition] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(column)) continue
    const [operator, ...rest] = condition.split('.')
    const value = rest.join('.')
    if (operator === 'eq') tests.push((row) => String(row[column]) === value)
    else if (operator === 'neq') tests.push((row) => String(row[column]) !== value)
    else if (operator === 'in') {
      const list = value
        .replace(/^\((.*)\)$/, '$1')
        .split(',')
        .map(unquote)
      tests.push((row) => list.includes(String(row[column])))
    } else if (operator === 'is') {
      tests.push((row) => String(row[column] ?? null) === value)
    }
  }
  return (row) => tests.every((test) => test(row))
}

const sortRows = (rows, order) => {
  if (!order) return rows
  const [column, direction] = order.split(',')[0].split('.')
  const sign = direction === 'desc' ? -1 : 1
  return [...rows].sort((a, b) =>
    a[column] > b[column] ? sign : a[column] < b[column] ? -sign : 0,
  )
}

/**
 * Handles `/rest/v1/<table>` for any schema the request names (Supabase sends it in the
 * Accept-Profile or Content-Profile header). Returns false for other paths.
 */
export const createFakePostgrest = ({ seed = {}, userId }) => {
  const tables = createTables(seed)
  return (request, body, send) => {
    const url = new URL(request.url, 'http://localhost')
    const match = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/)
    if (!match) return false
    const schema =
      request.headers['accept-profile'] ?? request.headers['content-profile'] ?? 'public'
    const key = `${schema}.${match[1]}`
    const rows = tables.get(key) ?? []
    tables.set(key, rows)
    const params = [...url.searchParams.entries()]
    const wanted = matcher(params)
    const wantsRows = (request.headers.prefer ?? '').includes('return=representation')

    if (request.method === 'GET' || request.method === 'HEAD') {
      const limit = Number(url.searchParams.get('limit') ?? Infinity)
      send(200, sortRows(rows.filter(wanted), url.searchParams.get('order')).slice(0, limit))
      return true
    }
    if (request.method === 'POST') {
      const now = new Date().toISOString()
      const added = [JSON.parse(body)].flat().map((row) => ({
        id: randomUUID(),
        created_at: now,
        updated_at: now,
        created_by: userId,
        is_deleted: false,
        deleted_at: null,
        deleted_by: null,
        ...row,
      }))
      rows.push(...added)
      send(201, wantsRows ? added : null)
      return true
    }
    if (request.method === 'PATCH') {
      const change = { ...JSON.parse(body), updated_at: new Date().toISOString() }
      const changed = rows.filter(wanted)
      changed.forEach((row) => Object.assign(row, change))
      send(wantsRows ? 200 : 204, wantsRows ? changed : null)
      return true
    }
    // No DELETE: the apps only soft delete (ADR-0003).
    send(405, { message: 'not supported by the fake' })
    return true
  }
}
