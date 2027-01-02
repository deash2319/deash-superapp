import { useId } from 'react'
import { cn } from '@/lib/utils'

type NookChoiceProps<T extends string> = {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** One of a few words, underlined when picked: no boxes. Radio buttons underneath. */
export const NookChoice = <T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: NookChoiceProps<T>) => {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex flex-wrap gap-x-7', className)}>
      {options.map((option) => (
        <label
          key={option.value}
          className="flex h-11 cursor-pointer items-center rounded-sm text-muted-foreground has-checked:font-semibold has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input
            type="radio"
            name={name}
            className="peer sr-only"
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span className="border-b-2 border-transparent pb-1 peer-checked:border-primary">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  )
}
