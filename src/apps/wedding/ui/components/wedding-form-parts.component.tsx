import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/lib/ui/button'

/** The small caps label over a form field, as in the design. */
export const FIELD_LABEL =
  'mt-4 mb-1.5 block text-[11px] tracking-[0.12em] text-muted-foreground uppercase'

/** Inputs on the cream background get the design's lighter fill and rounder corners. */
export const FIELD_INPUT = 'rounded-xl bg-card'

type BackHeaderProps = { kicker: string; title: string; backHref: string }

/** The top of a form: a back arrow, then a small label over a serif title. */
export const WeddingBackHeader = ({ kicker, title, backHref }: BackHeaderProps) => (
  <header className="flex items-center gap-1 px-3 pt-[calc(1.25rem+var(--theme-pill-room,0px))] pb-1">
    <Link
      href={backHref}
      aria-label="Back"
      className="flex size-11 shrink-0 items-center justify-center rounded-full"
    >
      <ChevronLeftIcon aria-hidden className="size-6" />
    </Link>
    <div className="min-w-0">
      <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">{kicker}</p>
      <h1 className="wedding-display truncate text-4xl leading-tight font-medium">{title}</h1>
    </div>
  </header>
)

type FormFooterProps = {
  saveLabel: string
  cancelHref: string
  error: string | null
  isSaving: boolean
  /**
   * `page` (the default) ends the form with Cancel and Save side by side. In a desktop side panel
   * (ADR-0021) Save has its own row and Cancel, under it, closes the panel.
   */
  placement?: 'page' | 'panel'
  /** In a panel, what Cancel does. */
  onCancel?: () => void
}

/** Save and Cancel, after the last field of a form. */
export const WeddingFormFooter = ({
  saveLabel,
  cancelHref,
  error,
  isSaving,
  placement = 'page',
  onCancel,
}: FormFooterProps) => {
  const isPanel = placement === 'panel'
  return (
    <div className={isPanel ? 'mt-6 border-t pt-3 pb-4' : 'px-6 pt-6'}>
      {error && (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {isPanel ? (
        <>
          <Button type="submit" size="block" disabled={isSaving} className="h-13 rounded-full">
            {saveLabel}
          </Button>
          <button
            type="button"
            onClick={onCancel}
            className="mt-1 flex h-11 w-full items-center justify-center text-sm font-medium text-muted-foreground"
          >
            Cancel
          </button>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Button asChild variant="ghost" className="h-13 rounded-full border border-input">
            <Link href={cancelHref}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isSaving} className="h-13 rounded-full">
            {saveLabel}
          </Button>
        </div>
      )}
    </div>
  )
}

type RemoveConfirmProps = {
  label: string
  question: string
  isConfirming: boolean
  onAsk: () => void
  onKeep: () => void
  onRemove: () => void
}

/** "Remove …" that asks once before it takes the row away (it is only marked deleted). */
export const WeddingRemove = ({
  label,
  question,
  isConfirming,
  onAsk,
  onKeep,
  onRemove,
}: RemoveConfirmProps) =>
  isConfirming ? (
    <div role="alert" className="mt-6 flex flex-col gap-2 rounded-xl border p-3">
      <p className="text-sm">{question}</p>
      <div className="flex gap-2">
        <Button type="button" variant="destructive" onClick={onRemove}>
          Remove
        </Button>
        <Button type="button" variant="ghost" onClick={onKeep}>
          Keep
        </Button>
      </div>
    </div>
  ) : (
    <button
      type="button"
      onClick={onAsk}
      className="mt-6 h-12 w-full rounded-full border border-(--wedding-earth) text-sm font-semibold text-(--wedding-earth)"
    >
      {label}
    </button>
  )

/** A message in place of a form whose row is gone. */
export const WeddingMissing = ({
  title,
  backHref,
  backLabel,
}: {
  title: string
  backHref: string
  backLabel: string
}) => (
  <div className="flex flex-col items-center gap-3 p-8 text-center">
    <h2 className="type-heading">{title}</h2>
    <p className="type-caption">It may have been removed.</p>
    <Link href={backHref} className="text-sm font-semibold text-(--wedding-link) underline">
      {backLabel}
    </Link>
  </div>
)
