const CHIP =
  'flex h-11 shrink-0 cursor-pointer items-center rounded-full border px-4 text-sm font-medium has-checked:border-transparent has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50'

type ChoiceChipsProps<T extends string> = {
  label: string
  value: T
  options: readonly T[]
  labels: Record<T, string>
  onChange: (value: T) => void
}

/** A row of one-pick chips under its name, scrolling sideways when long, for one-handed picking. */
export const ChoiceChips = <T extends string>({
  label,
  value,
  options,
  labels,
  onChange,
}: ChoiceChipsProps<T>) => (
  <fieldset className="flex min-w-0 flex-col gap-1.5">
    <legend className="mb-1.5 text-sm font-medium">{label}</legend>
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {options.map((option) => (
        <label key={option} className={CHIP}>
          <input
            type="radio"
            name={label}
            className="sr-only"
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {labels[option]}
        </label>
      ))}
    </div>
  </fieldset>
)
