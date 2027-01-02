import { ArrowLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/lib/ui/button'

type MoneyPageHeaderProps = {
  title: string
  /** The page one step up, which the arrow goes to. */
  back: { href: string; label: string }
}

/** The top of a page that isn't a tab: its name, and the way back. */
export const MoneyPageHeader = ({ title, back }: MoneyPageHeaderProps) => (
  <header className="-ml-2 flex items-center gap-1">
    <Button asChild variant="ghost" size="icon" aria-label={`Back to ${back.label}`}>
      <Link href={back.href}>
        <ArrowLeftIcon aria-hidden />
      </Link>
    </Button>
    <h1 className="type-title">{title}</h1>
  </header>
)
