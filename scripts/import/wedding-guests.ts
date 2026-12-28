/**
 * Loads the guest list from one sheet (CSV, one row per person) into the Wedding Planner.
 * Rows with the same group become one group; categories and roles it hasn't seen are created.
 * Safe to run again: rows already loaded (by code) are left alone.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… \
 *     pnpm import:wedding-guests guests.csv            # dry run: counts and problems only
 *     pnpm import:wedding-guests guests.csv --apply    # load them
 *
 * Columns: group, code, name, phone, side, categories, role, church, dinner, template
 * (see docs/import/wedding-guests-template.csv). Templates are matched by name and must exist.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const COLUMNS = [
  'group',
  'code',
  'name',
  'phone',
  'side',
  'categories',
  'role',
  'church',
  'dinner',
  'template',
] as const

/** Kept in step with CODE_PATTERN and SIDES in src/apps/wedding/domain/wedding.constants.ts. */
const CODE_PATTERN = /^[A-Za-z0-9-]{4,40}$/
const SIDES = ['deon', 'ash', 'both'] as const

export type SheetRow = {
  row: number
  group: string
  code: string
  name: string
  phone: string | null
  side: (typeof SIDES)[number]
  categories: string[]
  role: string | null
  church: boolean
  dinner: boolean
  template: string | null
}

/** Splits CSV text into cells; quotes may hold commas, and "" is a quote. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = []
  let cell = ''
  let row: string[] = []
  let quoted = false
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++
      row.push(cell)
      if (row.some((each) => each.trim())) rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  row.push(cell)
  if (row.some((each) => each.trim())) rows.push(row)
  return rows
}

const YES = ['yes', 'y', 'true', '1']
const NO = ['no', 'n', 'false', '0', '']

/** Reads the sheet and lists every problem with its row number (the header is row 1). */
export const readSheet = (text: string): { rows: SheetRow[]; problems: string[] } => {
  const [header = [], ...lines] = parseCsv(text)
  const names = header.map((cell) => cell.trim().toLowerCase())
  const missing = COLUMNS.filter((column) => !names.includes(column))
  if (missing.length > 0) return { rows: [], problems: [`Missing columns: ${missing.join(', ')}`] }

  const problems: string[] = []
  const seenCodes = new Map<string, number>()
  const rows = lines.flatMap((cells, index) => {
    const row = index + 2
    const cell = (column: (typeof COLUMNS)[number]) => (cells[names.indexOf(column)] ?? '').trim()
    const yesNo = (column: 'church' | 'dinner') => {
      const value = cell(column).toLowerCase()
      if (YES.includes(value)) return true
      if (!NO.includes(value)) problems.push(`Row ${row}: ${column} should be yes or no`)
      return false
    }
    const code = cell('code')
    const side = cell('side').toLowerCase()
    const church = yesNo('church')
    const dinner = yesNo('dinner')
    const before = problems.length
    if (!cell('group')) problems.push(`Row ${row}: no group`)
    if (!cell('name')) problems.push(`Row ${row}: no name`)
    if (!CODE_PATTERN.test(code)) {
      problems.push(`Row ${row}: code "${code}" should be 4 to 40 letters, digits or dashes`)
    } else if (seenCodes.has(code.toLowerCase())) {
      problems.push(`Row ${row}: code ${code} is also on row ${seenCodes.get(code.toLowerCase())}`)
    } else seenCodes.set(code.toLowerCase(), row)
    if (!SIDES.includes(side as SheetRow['side'])) {
      problems.push(`Row ${row}: side should be deon, ash or both`)
    }
    if (!church && !dinner) problems.push(`Row ${row}: invited to neither church nor dinner`)
    if (problems.length > before) return []
    return [
      {
        row,
        group: cell('group'),
        code,
        name: cell('name'),
        phone: cell('phone') || null,
        side: side as SheetRow['side'],
        categories: cell('categories')
          .split(',')
          .map((each) => each.trim())
          .filter(Boolean),
        role: cell('role') || null,
        church,
        dinner,
        template: cell('template') || null,
      },
    ]
  })
  return { rows, problems }
}

/** What the import reads and writes; Supabase in real runs, memory in tests. */
export type ImportDb = {
  /** The `source_ref`s of live rows from this import already in a table. */
  existingRefs: (table: string) => Promise<Set<string>>
  /** Live rows' ids by `source_ref` (this import's) or by name (templates). */
  idsByRef: (table: string) => Promise<Map<string, string>>
  templateIds: () => Promise<Map<string, string>>
  insert: (table: string, rows: Record<string, unknown>[]) => Promise<void>
}

const ref = {
  group: (name: string) => `group-${name.toLowerCase()}`,
  category: (name: string) => `category-${name.toLowerCase()}`,
  guest: (code: string) => code.toLowerCase(),
}

export type ImportCounts = { groups: number; guests: number; categories: number; links: number }

/**
 * Loads the rows that aren't there yet. With `apply` false it only counts what it would add.
 * Rows are marked `source = 'import'`, keyed by code, so a second run adds nothing.
 */
export const importGuests = async (
  db: ImportDb,
  householdId: string,
  rows: SheetRow[],
  apply: boolean,
): Promise<{ counts: ImportCounts; problems: string[] }> => {
  const templates = await db.templateIds()
  const problems = rows
    .filter((row) => row.template && !templates.has(row.template.toLowerCase()))
    .map((row) => `Row ${row.row}: no template called "${row.template}"`)
  if (problems.length > 0)
    return { counts: { groups: 0, guests: 0, categories: 0, links: 0 }, problems }

  const base = { household_id: householdId, source: 'import' }
  const write = async (table: string, toAdd: Record<string, unknown>[]) => {
    if (apply && toAdd.length > 0) await db.insert(table, toAdd)
    return toAdd.length
  }

  const groupRefs = await db.existingRefs('invites')
  const groups = [...new Set(rows.map((row) => row.group))].filter(
    (group) => !groupRefs.has(ref.group(group)),
  )
  const groupCount = await write(
    'invites',
    groups.map((name) => ({ ...base, name, source_ref: ref.group(name) })),
  )

  const categoryRefs = await db.existingRefs('categories')
  const wanted = new Map<string, 'circle' | 'role'>()
  rows.forEach((row) => {
    row.categories.forEach((name) => wanted.set(name, wanted.get(name) ?? 'circle'))
    if (row.role) wanted.set(row.role, 'role')
  })
  const newCategories = [...wanted].filter(([name]) => !categoryRefs.has(ref.category(name)))
  const categoryCount = await write(
    'categories',
    newCategories.map(([name, kind]) => ({ ...base, name, kind, source_ref: ref.category(name) })),
  )

  const groupIds = await db.idsByRef('invites')
  const guestRefs = await db.existingRefs('guests')
  const newGuests = rows.filter((row) => !guestRefs.has(ref.guest(row.code)))
  const positions = new Map<string, number>()
  const guestCount = await write(
    'guests',
    newGuests.map((row) => {
      const position = positions.get(row.group) ?? 0
      positions.set(row.group, position + 1)
      return {
        ...base,
        source_ref: ref.guest(row.code),
        invite_id: groupIds.get(ref.group(row.group)) ?? null,
        name: row.name,
        position,
        code: row.code,
        phone: row.phone,
        side: row.side,
        attends_church: row.church,
        attends_dinner: row.dinner,
        template_id: row.template ? (templates.get(row.template.toLowerCase()) ?? null) : null,
      }
    }),
  )

  const guestIds = await db.idsByRef('guests')
  const categoryIds = await db.idsByRef('categories')
  const linkRefs = await db.existingRefs('guest_categories')
  const links = rows.flatMap((row) =>
    [...row.categories, ...(row.role ? [row.role] : [])].map((name) => ({
      ...base,
      source_ref: `${ref.guest(row.code)}-${ref.category(name)}`,
      guest_id: guestIds.get(ref.guest(row.code)) ?? null,
      category_id: categoryIds.get(ref.category(name)) ?? null,
    })),
  )
  const linkCount = await write(
    'guest_categories',
    links.filter((link) => !linkRefs.has(link.source_ref)),
  )

  return {
    counts: { groups: groupCount, guests: guestCount, categories: categoryCount, links: linkCount },
    problems: [],
  }
}

const main = async () => {
  const { createClient } = await import('@supabase/supabase-js')
  const [path] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!path || !url || !key) {
    throw new Error(
      'Usage: NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… pnpm import:wedding-guests <file.csv> [--apply]',
    )
  }
  const apply = process.argv.includes('--apply')
  const { rows, problems } = readSheet(readFileSync(path, 'utf8'))
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    process.exitCode = 1
    return
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } })
  const wedding = supabase.schema('wedding')
  const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(error.message)
    return data
  }
  const household = check(
    await supabase
      .schema('core')
      .from('households')
      .select('id')
      .eq('is_deleted', false)
      .order('created_at')
      .limit(1),
  )?.[0]?.id as string | undefined
  if (!household) throw new Error('No household yet: run pnpm seed:household first')

  const live = async (table: string, columns: string) =>
    (check(
      await wedding
        .from(table)
        .select(columns)
        .eq('household_id', household)
        .eq('is_deleted', false),
    ) ?? []) as unknown as Record<string, string>[]
  const db: ImportDb = {
    existingRefs: async (table) =>
      new Set(
        (await live(table, 'source_ref, source'))
          .filter((row) => row.source === 'import')
          .map((row) => row.source_ref ?? ''),
      ),
    idsByRef: async (table) =>
      new Map(
        (await live(table, 'id, source_ref, source'))
          .filter((row) => row.source === 'import')
          .map((row) => [row.source_ref ?? '', row.id ?? '']),
      ),
    templateIds: async () =>
      new Map(
        (await live('templates', 'id, name')).map((row) => [
          (row.name ?? '').toLowerCase(),
          row.id ?? '',
        ]),
      ),
    insert: async (table, toAdd) => {
      check(await wedding.from(table).insert(toAdd))
    },
  }

  const result = await importGuests(db, household, rows, apply)
  if (result.problems.length > 0) {
    console.error(result.problems.join('\n'))
    process.exitCode = 1
    return
  }
  const { groups, guests, categories, links } = result.counts
  console.log(
    `${apply ? 'Added' : 'Would add'}: ${groups} groups, ${guests} guests, ${categories} categories, ${links} category links.`,
  )
  if (!apply) console.log('Dry run. Run again with --apply to load them.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
