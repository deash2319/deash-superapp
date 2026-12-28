'use client'

import { CheckIcon, PlusIcon } from 'lucide-react'
import { WIDGET_GROUP_LABELS, WIDGET_GROUPS } from '@/lib/hub-widgets/hub-widget.entity'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import type { WidgetInfo } from './hub-layout'

type HubAddWidgetProps = {
  widgets: readonly WidgetInfo[]
  /** The ids already on the page. */
  used: readonly string[]
  onAdd: (widget: WidgetInfo) => void
}

/** Every widget there is, by kind. Those on the page already are shown as such. */
export const HubAddWidget = ({ widgets, used, onAdd }: HubAddWidgetProps) => (
  <Sheet
    title="Add widget"
    description="It goes at the end; move it from there."
    trigger={
      <Button>
        <PlusIcon aria-hidden />
        Add widget
      </Button>
    }
  >
    {WIDGET_GROUPS.map((group) => {
      const inGroup = widgets.filter((widget) => widget.group === group)
      if (inGroup.length === 0) return null
      return (
        <section key={group} aria-labelledby={`hub-add-${group}`}>
          <h3 id={`hub-add-${group}`} className="mb-1 type-caption">
            {WIDGET_GROUP_LABELS[group]}
          </h3>
          <ul className="flex flex-col">
            {inGroup.map((widget) => {
              const isUsed = used.includes(widget.id)
              return (
                <li key={widget.id}>
                  <button
                    type="button"
                    disabled={isUsed}
                    onClick={() => onAdd(widget)}
                    className="flex min-h-13 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring disabled:hover:bg-transparent"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{widget.name}</span>
                      <span className="block type-caption">{widget.description}</span>
                    </span>
                    {isUsed ? (
                      <span className="flex shrink-0 items-center gap-1 type-caption">
                        <CheckIcon aria-hidden className="size-4" />
                        Added
                      </span>
                    ) : (
                      <PlusIcon aria-hidden className="size-5 shrink-0" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )
    })}
  </Sheet>
)
