import { cn } from '@/lib/utils'

type HealthLineSwitchProps = {
  label: string
  color: string
  isDotted?: boolean
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** Shows or hides one line of a chart, with the line itself as its key. */
export const HealthLineSwitch = ({
  label,
  color,
  isDotted = false,
  isOn,
  onChange,
}: HealthLineSwitchProps) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={() => onChange(!isOn)}
    className={cn(
      'flex h-9.5 items-center gap-2 rounded-full border bg-card px-3.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
      isOn ? 'border-foreground/55' : 'text-muted-foreground',
    )}
  >
    <svg aria-hidden width={22} height={8} className={isOn ? '' : 'opacity-55'}>
      <line
        x1={2}
        x2={20}
        y1={4}
        y2={4}
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray={isDotted ? '1 6' : undefined}
      />
    </svg>
    {label}
    <span aria-hidden className="text-[13px] font-normal">
      {isOn ? 'on' : 'off'}
    </span>
  </button>
)
