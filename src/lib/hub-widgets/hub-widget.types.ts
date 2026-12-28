import type { ReactNode } from 'react'
import type { WidgetGroup, WidgetSize } from './hub-widget.entity'

/**
 * Something the hub's home can show (ADR-0025). An app exports its own from `index.ts` as
 * `<slug>Widgets`, and `src/apps/widget-sources.ts` lists them, as Ask's sources are listed.
 *
 * `Body` is a server component: it reads its own data as the signed-in person, so RLS and
 * ADR-0013 decide what it may show. The page draws each one on its own, with its own loading and
 * error states. It never asks how it is styled or how wide it is: it uses the hub's tokens
 * (`--hub-*`), and container queries for its width.
 */
export type HubWidget = {
  /** `<slug>.<name>`. Saved in people's layouts, so it never changes once it is live. */
  id: string
  name: string
  /** One line in the Add widget list. */
  description: string
  group: WidgetGroup
  /** The sizes it looks right in; the first is the one it is added with. */
  sizes: readonly [WidgetSize, ...WidgetSize[]]
  Body: () => ReactNode | Promise<ReactNode>
  /** What can be set about it, such as which event to count to. Opened from the edit buttons. */
  Settings?: () => ReactNode | Promise<ReactNode>
  /** It reads nothing, so it can be sent before the server knows who is asking. */
  isStatic?: boolean
}
