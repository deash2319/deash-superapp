import { describe, expect, it } from 'vitest'
import { argsOf, createCalendarSupabaseFake, didCall, eqFilters } from './calendar-supabase.fake'

describe('the Supabase stand-in for tests', () => {
  it('records the chain of calls and answers by schema and table', async () => {
    const { client, queries } = createCalendarSupabaseFake({ 'calendar.events': { data: [1] } })
    const result = await client
      .schema('calendar')
      .from('events')
      .select('id')
      .eq('is_deleted', false)
    expect(result).toEqual({ data: [1], error: null })
    expect(queries[0]?.table).toBe('events')
    expect(argsOf(queries[0], 'select')).toEqual(['id'])
    expect(eqFilters(queries[0])).toEqual({ is_deleted: false })
    expect(didCall(queries[0], 'insert')).toBe(false)
  })

  it('lets an answer depend on the calls, and answers nothing when none is given', async () => {
    const { client } = createCalendarSupabaseFake({
      'calendar.badges': (calls) => ({ data: calls.length }),
    })
    expect((await client.schema('calendar').from('badges').select('id')).data).toBe(1)
    expect(await client.schema('core').from('profiles').select('id')).toEqual({
      data: null,
      error: null,
    })
  })
})
