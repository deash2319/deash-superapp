import { formatLongDate } from '../../domain/wedding-day.entity'
import type { GuestPage } from '../../domain/wedding-guest-page.entity'

/** "Our story": moments in order, each with its photo when there is one. */
export const WeddingGuestStory = ({ story }: { story: GuestPage['story'] }) => (
  <ol className="flex flex-col gap-6">
    {story.map((moment, index) => (
      <li key={`${moment.title}-${index}`} className="flex flex-col gap-2">
        {moment.photoUrl && (
          // Signed links change each visit, so Next's image cache would only waste them.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={moment.photoUrl}
            alt={moment.title}
            loading="lazy"
            className="w-full rounded-2xl object-cover"
          />
        )}
        <h3 className="wedding-display text-xl font-semibold">{moment.title}</h3>
        {moment.happenedOn && (
          <p className="text-xs tracking-[0.12em] text-muted-foreground uppercase">
            {formatLongDate(moment.happenedOn)}
          </p>
        )}
        {moment.body && <p className="whitespace-pre-line">{moment.body}</p>}
      </li>
    ))}
  </ol>
)
