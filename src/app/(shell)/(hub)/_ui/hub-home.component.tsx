import type { ReactNode } from 'react'

type HubHomeProps = {
  name: string | null
  partner: string | null
  /** Beside the greeting on a laptop. */
  action?: ReactNode
  /** Under the widgets on a phone, where the greeting has no room for it. */
  foot?: ReactNode
  children: ReactNode
}

const Avatar = ({ name, className }: { name: string; className: string }) => (
  <span
    role="img"
    aria-label={name}
    className={`flex size-11 items-center justify-center rounded-full border-2 border-background font-bold ${className}`}
  >
    {name.slice(0, 1).toUpperCase()}
  </span>
)

/** The home page's frame: the greeting, then the widgets. */
export const HubHome = ({ name, partner, action, foot, children }: HubHomeProps) => (
  <div className="flex flex-col gap-5 px-5 pt-[calc(2rem+var(--theme-pill-room,0px))] pb-6 lg:gap-7 lg:px-14 lg:pt-[calc(3rem+var(--theme-pill-room,0px))]">
    <header className="flex items-center justify-between gap-3">
      <div>
        <p className="text-[13px] font-medium tracking-wider text-(--hub-muted) uppercase lg:hidden">
          Our Hub
        </p>
        <h1 className="hub-serif text-3xl leading-tight font-semibold lg:text-[40px]">
          {name ? `Hi, ${name}` : 'Hi'}
        </h1>
      </div>
      {action}
      <div className="flex lg:hidden">
        {name && (
          <Avatar name={name} className="bg-(--hub-avatar) text-(--hub-avatar-foreground)" />
        )}
        {partner && (
          <Avatar name={partner} className="-ml-2.5 bg-(--hub-hero) text-(--hub-hero-foreground)" />
        )}
      </div>
    </header>

    {children}
    {foot}

    <p className="glass-on-picture text-center text-[13px] text-(--hub-muted) lg:hidden">
      Open an app, then Share › Add to Home Screen to give it its own icon.
    </p>
  </div>
)
