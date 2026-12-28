import { SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/lib/ui/button'

type AlignerTitleProps = {
  title: string
  subtitle?: string
  /** False while viewing someone else's treatment, whose settings are not yours to change. */
  canOpenSettings?: boolean
}

/** Screen heading with the way into Settings beside it. */
export const AlignerTitle = ({ title, subtitle, canOpenSettings = true }: AlignerTitleProps) => (
  <header className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h1 className="type-title">{title}</h1>
      {subtitle && <p className="type-caption">{subtitle}</p>}
    </div>
    {canOpenSettings && (
      <Button asChild variant="ghost" size="icon" className="text-(--aligner-link)">
        <Link href="/aligner/settings" aria-label="Settings">
          <SettingsIcon />
        </Link>
      </Button>
    )}
  </header>
)
