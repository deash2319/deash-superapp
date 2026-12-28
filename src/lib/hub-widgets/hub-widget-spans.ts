import type { WidgetSize } from './hub-widget.entity'

/** The grid the widgets sit on: 6 columns on a phone, 12 from 1024 px. */
export const WIDGET_GRID = 'grid grid-cols-6 gap-3 lg:grid-cols-12 lg:gap-5'

/** Columns each size takes. On a phone anything from medium up has the row to itself. */
export const WIDGET_SPANS: Record<WidgetSize, string> = {
  mini: 'col-span-2 lg:col-span-2',
  small: 'col-span-3 lg:col-span-3',
  medium: 'col-span-6 lg:col-span-4',
  wide: 'col-span-6 lg:col-span-6',
  large: 'col-span-6 lg:col-span-8',
  full: 'col-span-6 lg:col-span-12',
}
