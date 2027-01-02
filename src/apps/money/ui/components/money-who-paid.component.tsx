type Payer = { id: string; name: string }

type MoneyWhoPaidProps = {
  people: readonly Payer[]
  /** The id of whoever paid. */
  value: string
  onChange: (id: string) => void
}

/** Who paid, one tap each. With many names it goes on to the next line. */
export const MoneyWhoPaid = ({ people, value, onChange }: MoneyWhoPaidProps) => (
  <div role="group" aria-label="Who paid" className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <span aria-hidden>Who paid</span>
    <div className="ml-auto flex max-w-full flex-wrap rounded-3xl bg-secondary p-1">
      {people.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className="h-11 max-w-full min-w-16 truncate rounded-full px-4 text-sm font-medium text-secondary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:font-bold aria-pressed:text-primary-foreground"
        >
          {name}
        </button>
      ))}
    </div>
  </div>
)
