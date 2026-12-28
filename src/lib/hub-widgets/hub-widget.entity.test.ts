// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  matchPlacements,
  MAX_WIDGETS,
  readWidgetList,
  widgetListSchema,
  type WidgetSize,
} from './hub-widget.entity'

const week = { id: 'macros.week', size: 'medium' as const, options: { showOther: true } }
const ask = { id: 'hub.ask', size: 'full' as const }

describe('widgetListSchema', () => {
  it('takes widgets with their size and options', () => {
    expect(widgetListSchema.parse([week, ask])).toEqual([week, ask])
    expect(widgetListSchema.parse([])).toEqual([])
  })

  it('refuses the same widget twice, odd ids, unknown sizes and too many', () => {
    const refused = [
      [ask, ask],
      [{ id: 'Ask', size: 'full' }],
      [{ id: 'hub.ask', size: 'huge' }],
      [{ ...ask, options: { deep: { nested: true } } }],
      Array.from({ length: MAX_WIDGETS + 1 }, (_, n) => ({ id: `hub.w${n}`, size: 'mini' })),
    ]
    for (const list of refused) expect(widgetListSchema.safeParse(list).success).toBe(false)
  })
})

describe('readWidgetList', () => {
  it('leaves out only the entries that make no sense', () => {
    expect(readWidgetList([week, { id: 'hub.ask', size: 'huge' }, 7, ask, ask])).toEqual([
      week,
      ask,
    ])
  })

  it('keeps an empty home apart from none saved', () => {
    expect(readWidgetList([])).toEqual([])
    expect(readWidgetList(null)).toBeNull()
    expect(readWidgetList('hub.ask')).toBeNull()
  })
})

describe('matchPlacements', () => {
  const widget = (id: string, ...sizes: WidgetSize[]) => ({ id, sizes })

  it('skips a widget nobody provides any more and keeps the order', () => {
    const matched = matchPlacements(
      [ask, { id: 'gone.link', size: 'small' }, week],
      [widget('macros.week', 'medium'), widget('hub.ask', 'full')],
    )
    expect(matched.map(({ placement }) => placement)).toEqual([ask, week])
  })

  it('gives a widget its first size when the saved one is no longer offered', () => {
    const [first] = matchPlacements([ask], [widget('hub.ask', 'wide', 'medium')])
    expect(first?.placement.size).toBe('wide')
  })
})
