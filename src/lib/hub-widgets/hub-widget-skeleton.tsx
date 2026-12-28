/** Holds a widget's place while its data is read. */
export const HubWidgetSkeleton = ({ name }: { name: string }) => (
  <div
    role="status"
    aria-label={`Loading ${name}`}
    className="hub-surface flex h-full min-h-28 flex-col gap-3 p-5 lg:p-6"
  >
    <span className="h-3 w-1/3 animate-pulse rounded-full bg-(--hub-muted)/25" />
    <span className="mt-auto h-6 w-2/3 animate-pulse rounded-full bg-(--hub-muted)/25" />
  </div>
)
