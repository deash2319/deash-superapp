// A small in-memory stand-in for Supabase's REST API (PostgREST), so apps that read and write
// their tables can be tested end to end. It understands only what the apps send: `eq.`, `gte.`, `in.`
// and `is.null` filters, `order`, `limit` and `offset` on reads, upserts on `id`, updates, and the few
// functions in FUNCTIONS. Tables are named by schema (the Accept-Profile or Content-Profile header) and table, and start empty, except that
// each fake person is in one household.

const rows = new Map()

/** The person a request's token names, who the database fills in as `created_by` on new rows. */
export const personOf = ({ headers }) => {
  const claims = (headers.authorization ?? '').split('.')[1]
  return claims ? JSON.parse(Buffer.from(claims, 'base64url').toString()).sub : null
}

/** `<schema>.<table>` → the rows stored there. */
const tableOf = (name) => {
  if (!rows.has(name)) rows.set(name, [])
  return rows.get(name)
}

export const seedPostgrest = ({ userId, householdId }) => {
  tableOf('core.household_members').push({
    household_id: householdId,
    user_id: userId,
    is_deleted: false,
  })
}

const unquote = (value) => value.replace(/^"(.*)"$/, '$1')

/** Columns that the database fills in and an app reads back, by table. */
const COLUMN_DEFAULTS = {
  'core.user_app_prefs': {
    theme: 'system',
    laptop_layout: 'wide',
    shows_free_evenings: false,
    accents: {},
  },
  'fitness.friend_sharing': {
    is_paused: false,
    time_zone: 'Asia/Singapore',
    shows_workouts: false,
    shows_calories: false,
    shows_protein: false,
    shows_carbs: false,
    shows_fat: false,
    shows_progress: false,
  },
}

/** What is owed for a bill, as it is now. */
const sharesOf = (billId) =>
  tableOf('money.friend_shares').filter((row) => row.bill_id === billId && !row.is_deleted)

/** What a friend and one of the two people owe each other, as `money.friend_balance` adds it up. */
const friendBalance = (friendId, memberId) => {
  const isTheirs = (row) =>
    row.friend_id === friendId && row.member_id === memberId && !row.is_deleted
  const bills = tableOf('money.friend_bills')
  if (bills.some((bill) => bill.is_deleted && sharesOf(bill.id).some(isTheirs))) {
    throw new Error('fake PostgREST: a deleted bill still has shares')
  }
  const sum = (table, column) =>
    tableOf(table)
      .filter(isTheirs)
      .reduce(
        (total, row) => total + (row.direction === 'to-member' ? row[column] : -row[column]),
        0,
      )
  return sum('money.friend_shares', 'owes_cents') - sum('money.friend_payments', 'amount_cents')
}

/** Database functions the tests reach, by schema and name. They get the values and who calls. */
const FUNCTIONS = {
  /** Saves a bill with friends and what is owed for it, as the migration's function does. */
  'money.save_friend_bill': ({ p_bill, p_shares }, userId) => {
    const bills = tableOf('money.friend_bills')
    const before = bills.find((row) => row.id === p_bill.id)
    if (before?.is_deleted) return 'not-found'
    if (before) Object.assign(before, { ...p_bill, created_at: before.created_at })
    else bills.push({ ...p_bill, created_by: userId, is_deleted: false })
    for (const row of sharesOf(p_bill.id)) {
      if (!p_shares.some(({ id }) => id === row.id)) row.is_deleted = true
    }
    const shares = tableOf('money.friend_shares')
    for (const share of p_shares) {
      const row = shares.find(({ id }) => id === share.id)
      if (row) Object.assign(row, share)
      else shares.push({ ...share, bill_id: p_bill.id, settled_by: null, is_deleted: false })
    }
    return 'saved'
  },
  /** Records a payment unless something changed meanwhile, as the migration's function does. */
  'money.record_friend_payment': (values, userId) => {
    const payments = tableOf('money.friend_payments')
    const before = payments.find((row) => row.id === values.p_id)
    if (before) {
      const isSame = !before.is_deleted && before.amount_cents === values.p_amount_cents
      return isSame ? 'saved' : 'changed-meanwhile'
    }
    const open = tableOf('money.friend_shares')
      .filter(
        (row) =>
          row.friend_id === values.p_friend &&
          row.member_id === values.p_member &&
          !row.is_deleted &&
          !row.settled_by,
      )
      .map(({ id }) => id)
    const settlesOthers =
      values.p_settles.length > 0 && open.sort().join() !== [...values.p_settles].sort().join()
    const balance = friendBalance(values.p_friend, values.p_member)
    if (balance !== values.p_balance || settlesOthers) return 'changed-meanwhile'
    payments.push({
      id: values.p_id,
      friend_id: values.p_friend,
      member_id: values.p_member,
      direction: values.p_direction,
      amount_cents: values.p_amount_cents,
      paid_on: values.p_paid_on,
      created_by: userId,
      created_at: new Date().toISOString(),
      is_deleted: false,
    })
    for (const share of tableOf('money.friend_shares')) {
      if (values.p_settles.includes(share.id)) share.settled_by = values.p_id
    }
    return 'saved'
  },
  'money.undo_friend_payment': ({ p_id }) => {
    const payment = tableOf('money.friend_payments').find(
      (row) => row.id === p_id && !row.is_deleted,
    )
    if (!payment) return 'not-found'
    payment.is_deleted = true
    for (const share of tableOf('money.friend_shares')) {
      if (share.settled_by === p_id) share.settled_by = null
    }
    return 'saved'
  },
  /** Uses an invite once and keeps the friend, as the migration's function does (ADR-0029). */
  'fitness.accept_friend_invite': ({ p_code_hash, p_name, p_url, p_their_key, p_my_key_hash }) => {
    const invite = tableOf('fitness.friend_invites').find(
      (row) => row.code_hash === p_code_hash && !row.is_deleted,
    )
    if (!invite) return []
    invite.is_deleted = true
    const { owner_id, household_id } = invite
    tableOf('fitness.friend_links').push({
      id: crypto.randomUUID(),
      owner_id,
      household_id,
      name: p_name,
      url: p_url,
      their_key: p_their_key,
      my_key_hash: p_my_key_hash,
      is_deleted: false,
      created_at: new Date().toISOString(),
    })
    return [{ owner_id, household_id }]
  },
}

/** Query parameters that are not filters. */
const OPTIONS = ['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']

/** The `column=op.value` filters of a request, as tests on a row. */
const filtersOf = (params) =>
  [...params.entries()]
    .filter(([key]) => !OPTIONS.includes(key))
    .map(([column, filter]) => {
      if (filter.startsWith('eq.')) {
        const value = filter.slice(3)
        return (row) => String(row[column]) === value
      }
      if (filter.startsWith('gte.')) {
        const value = filter.slice(4)
        return (row) => String(row[column]) >= value
      }
      if (filter === 'is.null') return (row) => (row[column] ?? null) === null
      if (filter.startsWith('in.')) {
        const values = filter.slice(4, -1).split(',').map(unquote)
        return (row) => values.includes(String(row[column]))
      }
      throw new Error(`fake PostgREST does not understand ${column}=${filter}`)
    })

const matching = (table, params) => {
  const filters = filtersOf(params)
  return table.filter((row) => filters.every((test) => test(row)))
}

/** Answers a /rest/v1/ request; false when the path is not one. */
export const handlePostgrest = (request, body, send) => {
  const url = new URL(request.url, 'http://localhost')
  if (!url.pathname.startsWith('/rest/v1/')) return false
  try {
    answer(request, url, body, send)
  } catch (error) {
    send(400, { message: String(error) })
  }
  return true
}

const answer = (request, url, body, send) => {
  const params = url.searchParams
  const { headers } = request
  const schema = headers['accept-profile'] ?? headers['content-profile'] ?? 'public'
  const path = url.pathname.slice('/rest/v1/'.length)
  if (path.startsWith('rpc/')) {
    const call = FUNCTIONS[`${schema}.${path.slice('rpc/'.length)}`]
    if (!call) return send(404, { message: `fake PostgREST has no function ${schema}.${path}` })
    return send(200, call(JSON.parse(body || '{}'), personOf(request)))
  }
  const name = `${schema}.${path}`
  const table = tableOf(name)

  if (request.method === 'GET') {
    let found = matching(table, params)
    const order = params.get('order')
    if (order) {
      const [column, direction] = order.split('.')
      const sign = direction === 'desc' ? -1 : 1
      found = [...found].sort((a, b) => (String(a[column]) < String(b[column]) ? -sign : sign))
    }
    const offset = Number(params.get('offset') ?? 0)
    const limit = params.has('limit') ? Number(params.get('limit')) : found.length
    return send(200, found.slice(offset, offset + limit))
  }

  if (request.method === 'POST') {
    const currentUserId = personOf(request)
    const incoming = JSON.parse(body || '[]')
    for (const row of Array.isArray(incoming) ? incoming : [incoming]) {
      // A row sent without an id is a new one, and gets its id here as the database would give it.
      const index = row.id ? table.findIndex((existing) => existing.id === row.id) : -1
      // Like the real tables' column defaults.
      const now = new Date().toISOString()
      const defaults = {
        is_deleted: false,
        created_at: now,
        updated_at: now,
        ...COLUMN_DEFAULTS[name],
      }
      if (index === -1) {
        table.push({
          id: crypto.randomUUID(),
          ...defaults,
          user_id: currentUserId,
          owner_id: currentUserId,
          created_by: currentUserId,
          ...row,
        })
      } else table[index] = { ...table[index], ...row }
    }
    return send(201, null)
  }

  if (request.method === 'PATCH') {
    const change = JSON.parse(body || '{}')
    const changed = matching(table, params)
    // Like the real tables' trigger; Calendar uses it to tell that a row was saved in between.
    const now = new Date().toISOString()
    for (const row of changed) Object.assign(row, change, { updated_at: now })
    // `.select()` after an update asks for the changed rows; Money uses it to tell edits from adds.
    if (headers.prefer?.includes('return=representation')) return send(200, changed)
    return send(204, null)
  }

  send(405, { message: `fake PostgREST does not handle ${request.method}` })
}
