import { cn } from '@/lib/utils'

const TONES = {
  me: 'bg-primary text-primary-foreground',
  // The edge keeps it a circle on a box, or a pill, of the same colour.
  partner: 'border border-current/40 bg-secondary text-secondary-foreground',
}

type MoneyAvatarProps = { name: string; tone?: keyof typeof TONES; className?: string }

/** A person as a small circle with their first letter; the name always stands beside it. */
export const MoneyAvatar = ({ name, tone = 'partner', className }: MoneyAvatarProps) => (
  <span
    aria-hidden
    className={cn(
      'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
      TONES[tone],
      className,
    )}
  >
    {([...name.trim()][0] ?? '?').toUpperCase()}
  </span>
)
