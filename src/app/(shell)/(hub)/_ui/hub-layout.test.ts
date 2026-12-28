import { describe, expect, it } from 'vitest'
import type { WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'
import {
  addWidget,
  moveWidget,
  nextSize,
  removeWidget,
  resizeWidget,
  setWidgetOptions,
  type WidgetInfo,
} from './hub-layout'

const list: WidgetPlacement[] = [
  { id: 'a.one', size: 'small' },
  { id: 'b.two', size: 'full' },
  { id: 'c.three', size: 'medium' },
]
const info = (id: string, sizes: WidgetInfo['sizes']): WidgetInfo => ({
  id,
  name: id,
  description: '',
  group: 'numbers',
  sizes,
})
const ids = (items: WidgetPlacement[]) => items.map((item) => item.id)

describe('arranging widgets', () => {
  it('adds at the end in the first size, and never twice', () => {
    expect(addWidget(list, info('d.four', ['wide', 'small'])).at(-1)).toEqual({
      id: 'd.four',
      size: 'wide',
    })
    expect(addWidget(list, info('a.one', ['wide']))).toEqual(list)
  })

  it('removes one and leaves the list it was given alone', () => {
    expect(ids(removeWidget(list, 'b.two'))).toEqual(['a.one', 'c.three'])
    expect(list).toHaveLength(3)
  })

  it('moves to a place, stopping at either end', () => {
    expect(ids(moveWidget(list, 'c.three', 0))).toEqual(['c.three', 'a.one', 'b.two'])
    expect(ids(moveWidget(list, 'a.one', 1))).toEqual(['b.two', 'a.one', 'c.three'])
    expect(ids(moveWidget(list, 'a.one', 9))).toEqual(['b.two', 'c.three', 'a.one'])
    expect(ids(moveWidget(list, 'b.two', -4))).toEqual(['b.two', 'a.one', 'c.three'])
    expect(moveWidget(list, 'gone.one', 0)).toEqual(list)
  })

  it('goes round the sizes a widget comes in', () => {
    const widget = info('a.one', ['small', 'mini'])
    expect(nextSize(widget, 'small')).toBe('mini')
    expect(nextSize(widget, 'mini')).toBe('small')
    expect(nextSize(widget, 'full')).toBe('small')
    expect(resizeWidget(list, widget)[0]?.size).toBe('mini')
  })

  it('changes some options and keeps the rest', () => {
    const once = setWidgetOptions(list, 'a.one', { eventId: 'e1' })
    expect(setWidgetOptions(once, 'a.one', { showOther: true })[0]?.options).toEqual({
      eventId: 'e1',
      showOther: true,
    })
  })
})
