'use client'

const segment =
  'flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[calc(var(--radius)-0.25rem)] px-2 text-sm font-medium text-muted-foreground has-checked:bg-card has-checked:font-bold has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50'

export type FeedbackChoiceProps<T extends string> = {
  name: string
  /** Read out for the whole group; not shown. */
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}

/** A row of options where one is picked, such as Open or Closed. */
export const FeedbackChoice = <T extends string>({
  name,
  label,
  value,
  options,
  onChange,
}: FeedbackChoiceProps<T>) => (
  <fieldset className="flex rounded-md bg-secondary p-1">
    <legend className="sr-only">{label}</legend>
    {options.map((option) => (
      <label key={option.value} className={segment}>
        <input
          type="radio"
          name={name}
          value={option.value}
          checked={value === option.value}
          onChange={() => onChange(option.value)}
          className="sr-only"
        />
        {option.label}
      </label>
    ))}
  </fieldset>
)
