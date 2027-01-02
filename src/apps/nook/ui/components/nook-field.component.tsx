import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const LINE =
  'w-full border-b border-input bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:shadow-[0_1px_0_0_var(--primary)]'

const Labelled = ({
  id,
  label,
  className,
  children,
}: {
  id: string
  label: string
  className?: string
  children: ReactNode
}) => (
  <div className={cn('flex min-w-0 flex-col', className)}>
    <label htmlFor={id} className="text-sm text-muted-foreground">
      {label}
    </label>
    {children}
  </div>
)

type NookFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string
  fieldClassName?: string
}

/** One line to type on, like a line on paper. Text stays 16px so iOS does not zoom. */
export const NookField = ({ label, className, fieldClassName, ...props }: NookFieldProps) => {
  const id = useId()
  return (
    <Labelled id={id} label={label} className={className}>
      <input id={id} className={cn(LINE, 'h-10', fieldClassName)} {...props} />
    </Labelled>
  )
}

type NookTextProps = Omit<ComponentProps<'textarea'>, 'id'> & {
  label: string
  fieldClassName?: string
}

/** Several lines, growing with what is typed. */
export const NookText = ({ label, className, fieldClassName, ...props }: NookTextProps) => {
  const id = useId()
  return (
    <Labelled id={id} label={label} className={className}>
      <textarea
        id={id}
        rows={2}
        className={cn(LINE, 'field-sizing-content max-h-60 resize-none py-2', fieldClassName)}
        {...props}
      />
    </Labelled>
  )
}

/** A number typed in a field: null when empty or not a whole number. */
export const wholeNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : null)
