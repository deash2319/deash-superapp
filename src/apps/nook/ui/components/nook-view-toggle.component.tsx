import { BookCopyIcon, LibraryIcon, type LucideIcon } from 'lucide-react'

type View = { label: string; Icon: LucideIcon }

type NookViewToggleProps = {
  label: string
  /** The first view, then the second. */
  views: readonly [View, View]
  isSecond: boolean
  onChange: (isSecond: boolean) => void
}

export const LIBRARY_VIEWS = [
  { label: 'Covers', Icon: BookCopyIcon },
  { label: 'Shelf', Icon: LibraryIcon },
] as const satisfies readonly [View, View]

/** Two small buttons for the two ways to see a screen. */
export const NookViewToggle = ({ label, views, isSecond, onChange }: NookViewToggleProps) => (
  <div role="group" aria-label={label} className="flex overflow-hidden rounded-md border">
    {views.map(({ label: name, Icon }, at) => (
      <button
        key={name}
        type="button"
        aria-label={name}
        aria-pressed={isSecond === (at === 1)}
        onClick={() => onChange(at === 1)}
        className="flex h-9 w-10 items-center justify-center text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      >
        <Icon aria-hidden className="size-4.5" />
      </button>
    ))}
  </div>
)
