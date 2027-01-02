import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { DEFAULT_US_CATEGORIES } from './money.constants'

it('starts a new household with the same list that the migration gave to those before', () => {
  const sql = readFileSync(
    'supabase/migrations/20270102140000_money_add_small_categories.sql',
    'utf8',
  )
  for (const { name, icon, small } of DEFAULT_US_CATEGORIES) {
    expect(sql).toContain(`('${name.toLowerCase()}', '${icon}')`)
    for (const [position, [smallName, smallIcon]] of small.entries()) {
      expect(sql).toContain(
        `('${name.toLowerCase()}', '${smallName}', '${smallIcon}', ${position})`,
      )
    }
  }
})
