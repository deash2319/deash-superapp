import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import type { WidgetOptions, WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'

/** What the browser needs to know about a widget it can add, move or resize. */
export type WidgetInfo = Pick<HubWidget, 'id' | 'name' | 'description' | 'group' | 'sizes'>

type Layout = readonly WidgetPlacement[]

/** Every change to the arrangement is one of these: a list in, a new list out. */

export const addWidget = (list: Layout, { id, sizes }: WidgetInfo): WidgetPlacement[] =>
  list.some((item) => item.id === id) ? [...list] : [...list, { id, size: sizes[0] }]

export const removeWidget = (list: Layout, id: string): WidgetPlacement[] =>
  list.filter((item) => item.id !== id)

/** Moves a widget to a place in the list, counted from 0; past either end it stops there. */
export const moveWidget = (list: Layout, id: string, to: number): WidgetPlacement[] => {
  const moved = list.find((item) => item.id === id)
  if (!moved) return [...list]
  const rest = removeWidget(list, id)
  const at = Math.min(Math.max(to, 0), rest.length)
  return [...rest.slice(0, at), moved, ...rest.slice(at)]
}

/** The next size it comes in, round to the first again. */
export const nextSize = ({ sizes }: WidgetInfo, size: WidgetPlacement['size']) =>
  sizes[(sizes.indexOf(size) + 1) % sizes.length] ?? sizes[0]

export const resizeWidget = (list: Layout, info: WidgetInfo): WidgetPlacement[] =>
  list.map((item) => (item.id === info.id ? { ...item, size: nextSize(info, item.size) } : item))

export const setWidgetOptions = (
  list: Layout,
  id: string,
  change: WidgetOptions,
): WidgetPlacement[] =>
  list.map((item) => (item.id === id ? { ...item, options: { ...item.options, ...change } } : item))
