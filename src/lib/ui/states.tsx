import { LoaderCircleIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './button'

type EmptyStateProps = { title: string; message?: string; icon?: ReactNode; action?: ReactNode }

export const EmptyState = ({ title, message, icon, action }: EmptyStateProps) => (
  <div data-empty-state className="flex flex-col items-center gap-3 p-8 text-center">
    {icon}
    <h2 className="type-heading">{title}</h2>
    {message && <p className="type-caption">{message}</p>}
    {action}
  </div>
)

type ErrorStateProps = { title?: string; message: string; onRetry?: () => void }

export const ErrorState = ({
  title = 'Something went wrong',
  message,
  onRetry,
}: ErrorStateProps) => (
  <div role="alert" className="flex flex-col items-center gap-3 p-8 text-center">
    <h2 className="type-heading text-destructive">{title}</h2>
    <p className="type-caption">{message}</p>
    {onRetry && (
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
)

export const LoadingState = ({ label = 'Loading' }: { label?: string }) => (
  <div role="status" className="flex flex-col items-center gap-3 p-8">
    <LoaderCircleIcon aria-hidden className="size-6 animate-spin text-muted-foreground" />
    <span className="type-caption">{label}</span>
  </div>
)
