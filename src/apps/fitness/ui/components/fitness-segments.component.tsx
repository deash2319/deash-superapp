type SegmentsProps<T extends string> = {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}

/** Two or three choices side by side, one of them on. */
export const Segments = <T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentsProps<T>) => (
  <div role="radiogroup" aria-label={label} className="flex flex-1 gap-1 rounded-md bg-muted p-1">
    {options.map(([option, name]) => (
      <button
        key={option}
        type="button"
        role="radio"
        aria-checked={value === option}
        onClick={() => onChange(option)}
        className="h-10 flex-1 rounded-sm px-2 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-sm"
      >
        {name}
      </button>
    ))}
  </div>
)
