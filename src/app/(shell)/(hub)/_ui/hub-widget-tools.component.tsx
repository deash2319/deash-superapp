'use client'

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Maximize2Icon,
  SlidersHorizontalIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react'
import { WIDGET_SIZE_LABELS, type WidgetSize } from '@/lib/hub-widgets/hub-widget.entity'

type ToolProps = {
  tool: string
  label: string
  Icon: LucideIcon
  isOff?: boolean
  onClick: () => void
}

const Tool = ({ tool, label, Icon, isOff = false, onClick }: ToolProps) => (
  <button
    type="button"
    data-tool={tool}
    aria-label={label}
    title={label}
    disabled={isOff}
    onClick={onClick}
    className="grid h-11 max-w-11 min-w-9 flex-1 place-items-center rounded-xl outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-30 lg:h-9"
  >
    <Icon aria-hidden className="size-4.5" />
  </button>
)

type HubWidgetToolsProps = {
  name: string
  size: WidgetSize
  isFirst: boolean
  isLast: boolean
  canResize: boolean
  hasSettings: boolean
  onMove: (by: -1 | 1) => void
  onResize: () => void
  onSettings: () => void
  onRemove: () => void
}

/** A widget's buttons while the home page is being edited. Everything works without dragging. */
export const HubWidgetTools = (props: HubWidgetToolsProps) => (
  <div role="group" aria-label={`Edit ${props.name}`} className="flex flex-wrap justify-center p-1">
    <Tool
      tool="earlier"
      label={`Move ${props.name} earlier`}
      Icon={ChevronLeftIcon}
      isOff={props.isFirst}
      onClick={() => props.onMove(-1)}
    />
    <Tool
      tool="later"
      label={`Move ${props.name} later`}
      Icon={ChevronRightIcon}
      isOff={props.isLast}
      onClick={() => props.onMove(1)}
    />
    {props.canResize && (
      <Tool
        tool="size"
        label={`Change the size of ${props.name}, now ${WIDGET_SIZE_LABELS[props.size].toLowerCase()}`}
        Icon={Maximize2Icon}
        onClick={props.onResize}
      />
    )}
    {props.hasSettings && (
      <Tool
        tool="settings"
        label={`Set up ${props.name}`}
        Icon={SlidersHorizontalIcon}
        onClick={props.onSettings}
      />
    )}
    <Tool tool="remove" label={`Remove ${props.name}`} Icon={XIcon} onClick={props.onRemove} />
  </div>
)
