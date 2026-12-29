'use client'

import { PencilIcon, RotateCcwIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { HubScreen } from '@/lib/hub-prefs/hub-prefs.entity'
import type { WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'
import { HubWidgetProvider } from '@/lib/hub-widgets/hub-widget.provider'
import { HubWidgetSkeleton } from '@/lib/hub-widgets/hub-widget-skeleton'
import { WIDGET_GRID, WIDGET_SPANS } from '@/lib/hub-widgets/hub-widget-spans'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'
import { HubAddWidget } from './hub-add-widget.component'
import { HubHome } from './hub-home.component'
import {
  addWidget,
  moveWidget,
  removeWidget,
  resizeWidget,
  setWidgetOptions,
  type WidgetInfo,
} from './hub-layout'
import type { StartingPlacement } from './hub-starting-layout'
import { HubWidgetTools } from './hub-widget-tools.component'
import { useHubLayout, type SaveHubWidgets } from './use-hub-layout.hook'

/** A widget as the server drew it. */
export type DrawnWidget = { body: ReactNode; settings: ReactNode | null }

type HubEditableHomeProps = {
  name: string | null
  partner: string | null
  screen: HubScreen
  saved: readonly WidgetPlacement[] | null
  starting: readonly StartingPlacement[]
  /** Everything that can be on the page. */
  widgets: readonly WidgetInfo[]
  drawn: Readonly<Record<string, DrawnWidget>>
  save: SaveHubWidgets
}

/**
 * The home page once we know whose it is: their widgets, and "Edit home" to add, remove, move and
 * resize them. A widget's content is drawn by the server and only placed here.
 */
export const HubEditableHome = (props: HubEditableHomeProps) => {
  const { screen, starting, widgets, drawn } = props
  const { list, isOwn, change } = useHubLayout({
    screen,
    saved: props.saved,
    starting,
    drawnIds: Object.keys(drawn),
    save: props.save,
  })
  const [isEditing, setIsEditing] = useState(false)
  const [settingsFor, setSettingsFor] = useState<string | null>(null)
  const [dragged, setDragged] = useState<string | null>(null)
  // Dragging shows the new order as it goes and saves it once, when it is dropped.
  const [preview, setPreview] = useState<readonly WidgetPlacement[] | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const gridRef = useRef<HTMLUListElement>(null)
  const focusNext = useRef<string | null>(null)

  const infoOf = (id: string) => widgets.find((widget) => widget.id === id)
  const shown = (preview ?? list).filter(({ id }) => infoOf(id))
  // Before the first change the page has cards a phone hides; an arrangement keeps only its own.
  const editable: readonly WidgetPlacement[] = isOwn
    ? list
    : starting
        .filter((item) => screen === 'laptop' || !item.isLaptopOnly)
        .map(({ id, size }) => ({ id, size }))

  // Moving a card in the page can drop the focus; this puts it back on the button just used.
  useEffect(() => {
    const selector = focusNext.current
    if (!selector) return
    focusNext.current = null
    const [first, fallback] = selector
      .split('|')
      .map((part) => gridRef.current?.querySelector<HTMLButtonElement>(part))
    if (first && !first.disabled) first.focus()
    else fallback?.focus()
  })

  const move = (id: string, by: -1 | 1) => {
    const visible = editable.filter((item) => infoOf(item.id))
    const to = visible.findIndex((item) => item.id === id) + by
    const tool = (name: string) => `[data-widget="${id}"] [data-tool="${name}"]`
    focusNext.current =
      by < 0 ? `${tool('earlier')}|${tool('later')}` : `${tool('later')}|${tool('earlier')}`
    setAnnouncement(`${infoOf(id)?.name ?? 'Widget'} is now ${to + 1} of ${visible.length}.`)
    void change(moveWidget(visible, id, to))
  }

  const remove = (id: string) => {
    const before = [...editable]
    void change(removeWidget(editable, id))
    toast(`Removed ${infoOf(id)?.name ?? 'widget'}`, {
      action: { label: 'Undo', onClick: () => void change(before) },
    })
  }

  const reset = () => {
    const before = [...editable]
    void change(null)
    toast('Back to the starting page', {
      action: { label: 'Undo', onClick: () => void change(before) },
    })
  }

  const dragOver = (id: string) => {
    if (!dragged || dragged === id) return
    const base = preview ?? editable
    setPreview(
      moveWidget(
        base,
        dragged,
        base.findIndex((item) => item.id === id),
      ),
    )
  }

  const drop = () => {
    if (preview) void change(preview)
    setPreview(null)
    setDragged(null)
  }

  const settings = settingsFor ? drawn[settingsFor]?.settings : null
  const laptopOnly = new Set(
    isOwn || isEditing ? [] : starting.filter((item) => item.isLaptopOnly).map(({ id }) => id),
  )
  const spaced = new Set(
    isOwn || isEditing ? [] : starting.filter((item) => item.hasRoomBelow).map(({ id }) => id),
  )
  const items = isEditing ? (preview ?? editable).filter(({ id }) => infoOf(id)) : shown
  const editButton = (className: string) => (
    <Button variant="secondary" className={className} onClick={() => setIsEditing(true)}>
      <PencilIcon aria-hidden />
      Edit home
    </Button>
  )

  return (
    <HubHome
      name={props.name}
      partner={props.partner}
      action={!isEditing && editButton('hidden lg:inline-flex')}
      foot={!isEditing && editButton('self-center lg:hidden')}
    >
      {isEditing && (
        <div
          role="group"
          aria-label="Edit home"
          className="hub-surface sticky top-2 z-10 flex items-center gap-1 p-2 *:px-3 lg:gap-2 lg:*:px-4"
        >
          <HubAddWidget
            widgets={widgets}
            used={items.map(({ id }) => id)}
            onAdd={(widget) => {
              setAnnouncement(`Added ${widget.name} at the end.`)
              void change(addWidget(editable, widget))
            }}
          />
          <Button variant="ghost" onClick={reset} disabled={!isOwn}>
            <RotateCcwIcon aria-hidden />
            Reset
          </Button>
          <Button variant="secondary" className="ml-auto" onClick={() => setIsEditing(false)}>
            Done
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {items.length === 0 && (
        <p className="glass-on-picture py-10 text-center text-(--hub-muted)">
          Nothing here yet.{' '}
          {isEditing ? 'Add a widget to start.' : 'Tap Edit home to add a widget.'}
        </p>
      )}
      <ul ref={gridRef} aria-label="Widgets" className={WIDGET_GRID}>
        {items.map((item, index) => {
          const info = infoOf(item.id)
          if (!info) return null
          const widget = drawn[item.id]
          return (
            <li
              key={item.id}
              data-widget={item.id}
              data-size={item.size}
              draggable={isEditing}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                setDragged(item.id)
              }}
              onDragOver={(event) => {
                if (!dragged) return
                event.preventDefault()
                dragOver(item.id)
              }}
              onDrop={(event) => event.preventDefault()}
              onDragEnd={drop}
              className={cn(
                'group/widget @container flex min-w-0 flex-col',
                WIDGET_SPANS[item.size],
                laptopOnly.has(item.id) && 'hidden lg:flex',
                spaced.has(item.id) && 'mb-2',
                isEditing &&
                  'cursor-grab rounded-3xl outline-2 -outline-offset-1 outline-(--hub-muted)/60 outline-dashed',
                dragged === item.id && 'opacity-40',
              )}
            >
              <HubWidgetProvider
                value={{
                  options: item.options ?? {},
                  setOptions: (options) =>
                    void change(setWidgetOptions(editable, item.id, options)),
                  openSettings: () => setSettingsFor(item.id),
                }}
              >
                {/* While editing, a tap is for the buttons below, not for what the card does. */}
                <div inert={isEditing} className="min-h-0 flex-1">
                  {widget ? widget.body : <HubWidgetSkeleton name={info.name} />}
                </div>
              </HubWidgetProvider>
              {isEditing && (
                <HubWidgetTools
                  name={info.name}
                  size={item.size}
                  isFirst={index === 0}
                  isLast={index === items.length - 1}
                  canResize={info.sizes.length > 1}
                  hasSettings={Boolean(widget?.settings)}
                  onMove={(by) => move(item.id, by)}
                  onResize={() => void change(resizeWidget(editable, info))}
                  onSettings={() => setSettingsFor(item.id)}
                  onRemove={() => remove(item.id)}
                />
              )}
            </li>
          )
        })}
      </ul>

      <Sheet
        title={(settingsFor && infoOf(settingsFor)?.name) || 'Widget'}
        open={Boolean(settings)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSettingsFor(null)
        }}
      >
        {settingsFor && (
          <HubWidgetProvider
            value={{
              options: list.find((item) => item.id === settingsFor)?.options ?? {},
              setOptions: (options) => {
                void change(setWidgetOptions(editable, settingsFor, options))
                setSettingsFor(null)
              },
              openSettings: () => {},
            }}
          >
            {settings}
          </HubWidgetProvider>
        )}
      </Sheet>
    </HubHome>
  )
}
