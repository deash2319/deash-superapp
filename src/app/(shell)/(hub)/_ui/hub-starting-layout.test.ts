import { describe, expect, it } from 'vitest'
import { widgetListSchema } from '@/lib/hub-widgets/hub-widget.entity'
import { startingLayout } from './hub-starting-layout'

describe('startingLayout', () => {
  const layout = startingLayout([{ slug: 'macros' }, { slug: 'money' }])

  it('ends with a tile for every app, in the registry’s order', () => {
    expect(layout.slice(-2).map((item) => item.id)).toEqual(['macros.link', 'money.link'])
  })

  it('keeps the countdown off phones, as before', () => {
    expect(layout.filter((item) => item.isLaptopOnly)).toHaveLength(1)
  })

  it('is a list that could be saved', () => {
    expect(widgetListSchema.safeParse(layout).success).toBe(true)
  })
})
