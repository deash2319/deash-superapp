'use client'

import { LaptopIcon, SmartphoneIcon, type LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { useReducedMotion } from '@/lib/glass/use-glass-falling.hook'
import {
  HUB_BACKDROP_INFO,
  HUB_BACKDROPS,
  HUB_EFFECT_LABELS,
  HUB_EFFECTS,
  HUB_STYLE_LABELS,
  HUB_STYLES,
  type HubStyle,
} from '@/lib/hub-prefs/hub-prefs.entity'
import { useChooseHubLook, useHubLook, type SaveHubLook } from '@/lib/hub-prefs/use-hub-look.hook'
import { cn } from '@/lib/utils'

const Section = ({
  title,
  about,
  children,
}: {
  title: string
  about: string
  children: ReactNode
}) => {
  const id = useId()
  return (
    <section aria-labelledby={id} className="hub-surface p-5 lg:p-6">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      <p className="mt-0.5 mb-4 max-w-[62ch] text-sm text-(--hub-muted)">{about}</p>
      {children}
    </section>
  )
}

type Choice<T extends string> = { value: T; label: string }

/** Native radio buttons drawn as pills, so arrow keys and screen readers work as they should. */
const Pills = <T extends string>({
  legend,
  choices,
  value,
  onChoose,
}: {
  legend: string
  choices: readonly Choice<T>[]
  value: T
  onChoose: (value: T) => void
}) => {
  const name = useId()
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{legend}</legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="flex min-h-11 cursor-pointer items-center rounded-xl border border-input px-4 text-sm font-medium has-checked:border-transparent has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring"
        >
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={choice.value === value}
            onChange={() => onChoose(choice.value)}
            className="sr-only"
          />
          {choice.label}
        </label>
      ))}
    </fieldset>
  )
}

const STYLE_CHOICES = HUB_STYLES.map((value) => ({ value, label: HUB_STYLE_LABELS[value] }))
const EFFECT_CHOICES = HUB_EFFECTS.map((value) => ({ value, label: HUB_EFFECT_LABELS[value] }))

const ScreenStyle = ({
  Icon,
  screen,
  value,
  onChoose,
}: {
  Icon: LucideIcon
  screen: string
  value: HubStyle
  onChoose: (value: HubStyle) => void
}) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t py-3 last:pb-0">
    <Icon aria-hidden className="size-5" />
    <span className="mr-auto font-medium">{screen}</span>
    <Pills
      legend={`Style on ${screen.toLowerCase()}`}
      choices={STYLE_CHOICES}
      value={value}
      onChoose={onChoose}
    />
  </div>
)

/** Our Hub's settings: how the hub looks for the person signed in, on each of their screens. */
export const HubSettings = ({ save }: { save: SaveHubLook }) => {
  const look = useHubLook()
  const { choose, hasFailed } = useChooseHubLook(save)
  const isReduced = useReducedMotion()
  const backdropName = useId()
  const usesGlass = look.laptopStyle === 'glass' || look.phoneStyle === 'glass'

  return (
    <div className="flex flex-col gap-4">
      {hasFailed && (
        <p role="alert" className="text-sm font-medium text-destructive">
          This device changed, but saving it for your other devices didn&apos;t work. Try again.
        </p>
      )}
      <Section
        title="Style"
        about="For Our Hub and every app. Set each screen on its own. Only yours changes, not the other person's."
      >
        <ScreenStyle
          Icon={LaptopIcon}
          screen="Laptop"
          value={look.laptopStyle}
          onChoose={(laptopStyle) => void choose({ laptopStyle })}
        />
        <ScreenStyle
          Icon={SmartphoneIcon}
          screen="Phone"
          value={look.phoneStyle}
          onChoose={(phoneStyle) => void choose({ phoneStyle })}
        />
      </Section>

      {usesGlass && (
        <>
          <Section title="Glass backdrop" about="What is behind the glass, on any screen using it.">
            <fieldset className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <legend className="sr-only">Glass backdrop</legend>
              {HUB_BACKDROPS.map((backdrop) => (
                <label
                  key={backdrop}
                  className="group cursor-pointer text-sm font-medium has-checked:font-bold"
                >
                  <input
                    type="radio"
                    name={backdropName}
                    value={backdrop}
                    checked={look.backdrop === backdrop}
                    onChange={() => void choose({ backdrop })}
                    className="sr-only"
                  />
                  <span
                    className={cn(
                      'mb-2 block aspect-16/10 rounded-2xl border bg-cover bg-center outline-offset-3 group-has-checked:outline-3 group-has-checked:outline-(--hub-ink)',
                      'group-has-focus-visible:ring-3 group-has-focus-visible:ring-ring',
                    )}
                    style={{ backgroundImage: `url(/hub/${backdrop}-thumb.webp)` }}
                  />
                  {HUB_BACKDROP_INFO[backdrop].name}
                </label>
              ))}
            </fieldset>
            <p className="mt-4 text-[13px] text-(--hub-muted)">
              Snowy valley: “Tunnel View, Yosemite, on a snowy morning” by rjshade,{' '}
              <a
                href="https://creativecommons.org/licenses/by/2.0/"
                className="underline"
                target="_blank"
                rel="noreferrer"
              >
                CC BY 2.0
              </a>
              . The other three were drawn for Our Hub.
            </p>
          </Section>
          <Section title="What falls" about="Match backdrop picks the one that suits the scene.">
            <Pills
              legend="What falls"
              choices={EFFECT_CHOICES}
              value={look.effect}
              onChoose={(effect) => void choose({ effect })}
            />
            {isReduced && (
              <p className="mt-3 text-sm text-(--hub-muted)">
                Your device is set to reduce motion, so nothing falls here.
              </p>
            )}
          </Section>
        </>
      )}
    </div>
  )
}
