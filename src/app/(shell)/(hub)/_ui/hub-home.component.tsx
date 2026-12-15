import { MessageCircleIcon } from 'lucide-react'
import Link from 'next/link'
import type { AppManifest } from '@/lib/app-manifest'
import { EmptyState } from '@/lib/ui/states'
import { countdownSample, nextEventSample } from './hub-mock.constants'

type HubHomeProps = {
  name: string | null
  partner: string | null
  apps: readonly AppManifest[]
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

const SampleLabel = () => (
  <span className="rounded-full border border-current px-2 py-0.5 text-[11px] opacity-80">
    Sample data
  </span>
)

export const HubHome = ({ name, partner, apps }: HubHomeProps) => (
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
      <div className="flex lg:hidden">
        {name && (
          <Avatar name={name} className="bg-(--hub-avatar) text-(--hub-avatar-foreground)" />
        )}
        {partner && (
          <Avatar name={partner} className="-ml-2.5 bg-(--hub-hero) text-(--hub-hero-foreground)" />
        )}
      </div>
    </header>

    <div className="grid gap-5 lg:grid-cols-3">
      <section className="rounded-[20px] bg-(--hub-hero) px-5 py-4.5 text-(--hub-hero-foreground) lg:col-span-2 lg:rounded-3xl lg:p-6">
        <div className="flex items-center justify-between gap-3 text-(--hub-hero-muted)">
          <h2 className="text-xs font-medium tracking-wider uppercase">Next on our calendar</h2>
          <SampleLabel />
        </div>
        <p className="mt-1.5 text-xl font-bold lg:text-[26px]">{nextEventSample.title}</p>
        <p className="mt-1 text-sm text-(--hub-hero-muted)">{nextEventSample.when}</p>
      </section>

      <section className="hidden rounded-3xl bg-card p-6 text-card-foreground lg:block">
        <div className="flex items-center justify-between gap-3 text-(--hub-muted)">
          <h2 className="text-xs font-medium tracking-wider uppercase">Together</h2>
          <SampleLabel />
        </div>
        <p className="mt-2 text-[26px] font-bold">{countdownSample.days} days</p>
        <p className="mt-1 text-sm text-(--hub-muted)">to {countdownSample.until}</p>
      </section>
    </div>

    <Link
      href="/ask"
      className="flex items-center gap-3 rounded-[20px] bg-card px-5 py-4 text-card-foreground lg:rounded-3xl lg:px-6"
    >
      <MessageCircleIcon aria-hidden className="size-6 shrink-0 text-(--hub-accent)" />
      <span>
        <span className="block font-bold">Ask about our data</span>
        <span className="block text-[13px] text-(--hub-muted)">
          Get answers from our mini apps in plain words.
        </span>
      </span>
    </Link>

    <section aria-labelledby="hub-apps" className="flex flex-col gap-3 lg:gap-5">
      <h2 id="hub-apps" className="text-lg font-bold lg:text-xl">
        Our mini apps
      </h2>
      {apps.length === 0 ? (
        <EmptyState title="No apps yet" message="Apps appear here as they are added." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {apps.map(({ slug, name: appName, description, icon: Icon }) => (
            <li key={slug} data-app={slug}>
              <Link
                href={`/${slug}`}
                className="hub-tile flex h-[150px] flex-col justify-between rounded-[20px] p-4 lg:h-[230px] lg:rounded-3xl lg:p-6"
              >
                <span className="hub-chip -m-1.5 flex size-11 items-center justify-center rounded-2xl">
                  <Icon aria-hidden className="size-8" strokeWidth={1.8} />
                </span>
                <span>
                  <span className="block font-bold lg:text-[22px]">{appName}</span>
                  <span className="mt-0.5 block text-[13px] text-(--hub-muted) lg:text-sm">
                    {description}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>

    <p className="text-center text-[13px] text-(--hub-muted) lg:hidden">
      Open an app, then Share › Add to Home Screen to give it its own icon.
    </p>
  </div>
)
