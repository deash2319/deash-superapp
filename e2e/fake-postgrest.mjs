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

/** Money's rows are only for the person's own household, as its access rules have it. */
const isVisible = (schema, userId) => {
  // A job signs in as nobody and sees everything.
  if (schema !== 'money' || !userId) return () => true
  const own = tableOf('core.household_members').find((row) => row.user_id === userId)?.household_id
  return (row) => row.household_id === own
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
  'money.categories': { icon: null, parent_id: null },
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

/** How long the sorting of a new bill takes here. */
const SORTING_MS = 1_500

/**
 * Stands in for the sorting of bills: one without a category that names a ramen shop goes in Ramen
 * a moment later, if nobody filed it by then. Every other one is left for a person.
 */
const sortLater = (row) => {
  row.sort_tries = 0
  setTimeout(() => {
    const ramen = tableOf('money.categories').find(
      ({ name, household_id, is_deleted }) =>
        name === 'Ramen' && household_id === row.household_id && !is_deleted,
    )
    if (row.sort_tries === null || row.is_deleted) return
    row.sort_tries = null
    if (!row.description.startsWith('Ippudo') || !ramen) return
    Object.assign(row, { category_id: ramen.id, category_set_by: 'auto' })
  }, SORTING_MS).unref()
}

/** Keeps who filed a bill, as the trigger on `money.shared_expenses` does. */
const noteCategory = (row, before) => {
  if (!before && !row.category_id) return sortLater(row)
  if (before && before.category_id === row.category_id) return
  Object.assign(row, { category_set_by: 'person', sort_tries: null })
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

/** What the other person owes `memberId`, as `money.us_balance` adds it up. */
const usBalance = (householdId, memberId) => {
  const live = (table) =>
    tableOf(table).filter((row) => row.household_id === householdId && !row.is_deleted)
  const bills = live('money.shared_expenses').map((row) =>
    row.paid_by === memberId ? row.other_owes_cents : -row.other_owes_cents,
  )
  const paid = live('money.settlements').map((row) =>
    row.from_id === memberId ? row.amount_cents : -row.amount_cents,
  )
  return [...bills, ...paid].reduce((total, cents) => total + cents, 0)
}

/** Takes away the live rows of a table that a test picks. */
const dropWhere = (table, isPicked) => {
  for (const row of tableOf(table)) if (!row.is_deleted && isPicked(row)) row.is_deleted = true
}

const dropScanPart = (table, scanId) => {
  const gone = tableOf(table).filter((row) => row.scan_id === scanId && !row.is_deleted)
  for (const row of gone) {
    row.is_deleted = true
    dropWhere('money.friend_shares', (share) => share.bill_id === row.id)
  }
}

/** Database functions the tests reach, by schema and name. They get the values and who calls. */
const FUNCTIONS = {
  /** Saves a bill with friends and what is owed for it, as the migration's function does. */
  'money.save_friend_bill': ({ p_bill, p_shares }, userId) => {
    const bills = tableOf('money.friend_bills')
    const before = bills.find((row) => row.id === p_bill.id)
    if (before?.is_deleted) return 'not-found'
    if (before) Object.assign(before, { ...p_bill, created_at: before.created_at })
    else bills.push({ ...p_bill, scan_id: null, created_by: userId, is_deleted: false })
    for (const row of sharesOf(p_bill.id)) {
      if (!p_shares.some(({ id }) => id === row.id)) row.is_deleted = true
    }
    const shares = tableOf('money.friend_shares')
    for (const share of p_shares) {
      const row = shares.find(({ id }) => id === share.id)
      if (row) Object.assign(row, share)
      else {
        const { household_id, id: bill_id } = p_bill
        shares.push({ ...share, household_id, bill_id, settled_by: null, is_deleted: false })
      }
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
    const friend = tableOf('money.friends').find(({ id }) => id === values.p_friend)
    payments.push({
      id: values.p_id,
      household_id: friend.household_id,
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
  /** Settles the bills on the screen unless something changed, as the migration's function does. */
  'money.settle_up': (values, userId) => {
    const before = tableOf('money.settlements').find((row) => row.id === values.p_id)
    if (before) {
      const isSame = !before.is_deleted && before.amount_cents === values.p_amount_cents
      return isSame ? 'saved' : 'changed-meanwhile'
    }
    const open = tableOf('money.shared_expenses').filter(
      (row) => row.household_id === values.p_household && !row.is_deleted && !row.settled_by,
    )
    const isAsSeen =
      values.p_settles.length === 0 ||
      open
        .map(({ id }) => id)
        .sort()
        .join() === [...values.p_settles].sort().join()
    if (!isAsSeen || usBalance(values.p_household, values.p_to) !== values.p_balance) {
      return 'changed-meanwhile'
    }
    tableOf('money.settlements').push({
      id: values.p_id,
      household_id: values.p_household,
      from_id: values.p_from,
      to_id: values.p_to,
      amount_cents: values.p_amount_cents,
      settled_on: values.p_settled_on,
      note: values.p_note,
      created_by: userId,
      created_at: new Date().toISOString(),
      is_deleted: false,
    })
    for (const row of open) if (values.p_settles.includes(row.id)) row.settled_by = values.p_id
    return 'saved'
  },
  'money.undo_settlement': ({ p_id }) => {
    dropWhere('money.settlements', (row) => row.id === p_id)
    for (const row of tableOf('money.shared_expenses')) {
      if (row.settled_by === p_id) row.settled_by = null
    }
    return 'saved'
  },
  /** Saves a receipt with both its parts, as the migration's function does. */
  'money.save_scan': ({ p_scan, p_items, p_expense, p_bill, p_shares }, userId) => {
    const scans = tableOf('money.scans')
    const before = scans.find((row) => row.id === p_scan.id)
    if (before?.is_deleted) return 'not-found'
    if (before) Object.assign(before, { ...p_scan, created_at: before.created_at })
    else scans.push({ ...p_scan, created_by: userId, is_deleted: false })
    dropWhere('money.scan_items', (row) => row.scan_id === p_scan.id)
    for (const item of p_items) {
      const row = tableOf('money.scan_items').find(({ id }) => id === item.id)
      const { household_id, id: scan_id } = p_scan
      const live = { ...item, household_id, scan_id, is_deleted: false }
      if (row) Object.assign(row, live)
      else tableOf('money.scan_items').push(live)
    }
    if (p_expense) {
      const expenses = tableOf('money.shared_expenses')
      const row = expenses.find(({ id, is_deleted }) => id === p_expense.id && !is_deleted)
      const { household_id } = p_scan
      if (row) Object.assign(row, { ...p_expense, created_at: row.created_at })
      else {
        expenses.push({
          ...COLUMN_DEFAULTS['money.shared_expenses'],
          ...p_expense,
          household_id,
          scan_id: p_scan.id,
          created_by: userId,
          is_deleted: false,
        })
        noteCategory(expenses.at(-1), null)
      }
    } else {
      dropScanPart('money.shared_expenses', p_scan.id)
      dropWhere('money.shared_expenses', (row) => row.id === p_scan.id)
    }
    if (p_bill) {
      FUNCTIONS['money.save_friend_bill']({ p_bill, p_shares }, userId)
      tableOf('money.friend_bills').find(({ id }) => id === p_bill.id).scan_id = p_scan.id
    } else dropScanPart('money.friend_bills', p_scan.id)
    return 'saved'
  },
  'money.delete_scan': ({ p_id }) => {
    dropWhere('money.scans', (row) => row.id === p_id)
    dropWhere('money.scan_items', (row) => row.scan_id === p_id)
    dropScanPart('money.shared_expenses', p_id)
    dropScanPart('money.friend_bills', p_id)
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
    let found = matching(table, params).filter(isVisible(schema, personOf(request)))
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
    const kept = []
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
        if (name === 'money.shared_expenses') noteCategory(table.at(-1), null)
        kept.push(table.at(-1))
      } else {
        table[index] = { ...table[index], ...row, updated_at: now }
        kept.push(table[index])
      }
    }
    // `.select()` after a write asks for the rows as they are kept; `.single()` for the one row.
    if (!headers.prefer?.includes('return=representation')) return send(201, null)
    const wantsOne = headers.accept?.includes('vnd.pgrst.object')
    return send(201, wantsOne ? kept[0] : kept)
  }

  if (request.method === 'PATCH') {
    const change = JSON.parse(body || '{}')
    const changed = matching(table, params)
    // Like the real tables' trigger; Calendar uses it to tell that a row was saved in between.
    const now = new Date().toISOString()
    for (const row of changed) {
      const before = { ...row }
      Object.assign(row, change, { updated_at: now })
      if (name === 'money.shared_expenses') noteCategory(row, before)
    }
    // `.select()` after an update asks for the changed rows; Money uses it to tell edits from adds.
    if (headers.prefer?.includes('return=representation')) return send(200, changed)
    return send(204, null)
  }

  send(405, { message: `fake PostgREST does not handle ${request.method}` })
}
