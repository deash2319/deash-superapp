type HealthSegmentsProps<T extends string> = {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}

/** Two or three views to pick from, beside a page's title. */
export const HealthSegments = <T extends string>({
  label,
  value,
  options,
  onChange,
}: HealthSegmentsProps<T>) => (
  <div
    role="group"
    aria-label={label}
    className="flex gap-0.5 rounded-[13px] border bg-card p-[3px]"
  >
    {options.map(([option, name]) => (
      <button
        key={option}
        type="button"
        aria-pressed={value === option}
        onClick={() => onChange(option)}
        className="h-8 rounded-[10px] px-3.5 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      >
        {name}
      </button>
    ))}
  </div>
)
