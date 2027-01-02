import { ArrowLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/lib/ui/button'

type MoneyPageHeaderProps = {
  title: string
  /** One step up, which the arrow goes to: a page, or the step before on the same page. */
  back: { label: string } & ({ href: string } | { onPress: () => void })
  /** When it takes the place of another step, so a screen reader goes on from the top of it. */
  isNextStep?: boolean
}

/** As the `ref` of a heading that can take the focus: puts it there once it shows. */
export const focusHeading = (heading: HTMLHeadingElement | null) => heading?.focus()

/** The top of a page that isn't a tab: its name, and the way back. */
export const MoneyPageHeader = ({ title, back, isNextStep = false }: MoneyPageHeaderProps) => {
  const arrow = <ArrowLeftIcon aria-hidden />
  const label = `Back to ${back.label}`
  return (
    <header className="-ml-2 flex items-center gap-1">
      {'href' in back ? (
        <Button asChild variant="ghost" size="icon" aria-label={label}>
          <Link href={back.href}>{arrow}</Link>
        </Button>
      ) : (
        <Button variant="ghost" size="icon" aria-label={label} onClick={back.onPress}>
          {arrow}
        </Button>
      )}
      <h1
        ref={isNextStep ? focusHeading : undefined}
        tabIndex={-1}
        className="min-w-0 type-title break-words outline-none"
      >
        {title}
      </h1>
    </header>
  )
}
