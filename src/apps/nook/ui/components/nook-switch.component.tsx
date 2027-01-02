type NookSwitchProps = { label: string; isOn: boolean; onChange: (isOn: boolean) => void }

/** A switch with its words on the left, filling the row. */
export const NookSwitch = ({ label, isOn, onChange }: NookSwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={isOn}
    onClick={() => onChange(!isOn)}
    className="group flex min-h-11 w-full items-center justify-between gap-4 rounded-md text-left font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
  >
    {label}
    <span
      aria-hidden
      className="relative h-7 w-12 shrink-0 rounded-full bg-current/25 transition-colors duration-(--motion-fast) group-aria-checked:bg-primary"
    >
      <span className="absolute top-1 left-1 size-5 rounded-full bg-background shadow-sm transition-[translate] duration-(--motion-fast) ease-standard group-aria-checked:translate-x-5" />
    </span>
  </button>
)
