# deash's cal! — shared calendar

A mobile-first shared calendar for two people, built with Next.js (App Router),
Tailwind CSS, and Supabase (auth + database). Deployed on Vercel.

## What's in here

- `app/` — pages (`/` the calendar, `/login` sign-in)
- `components/` — `CalendarApp.jsx` (the whole calendar UI), `ThemeToggle.jsx`
- `lib/` — Supabase clients (`supabaseClient.js` browser, `supabaseServer.js`
  server) and `parser.js` (the rule-based text parser for "beach holiday, aug
  10 to aug 15" style input — free, no API calls)
- `middleware.js` — redirects signed-out visitors to `/login`
- `supabase/schema.sql` — run this once in the Supabase SQL editor to create
  the `people` and `events` tables
- `public/icons/` — the beige app icon (home-screen icon, favicon, PWA icons)
- `public/manifest.json` — makes "Add to Home Screen" work like an app

## Local development

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL + anon key
npm run dev
```

## Recurring events

Add "every day", "daily", "every week", "weekly", "every Monday" (or any
weekday), "every month", "monthly", "every year", "yearly"/"annually" to a
typed event to make it repeat — e.g. "gym every monday 7am" or "rent due
monthly". Recurring events are stored once and expanded on the fly for
whichever days are on screen, so there's no limit on how far into the
future they show up.

Limitations worth knowing:
- Cancelling a recurring event removes the whole series, not a single
  occurrence.
- Date ranges ("aug 10 to aug 15") can't also be recurring.
- For monthly/yearly recurrence, the day-of-month (or day-of-year) is
  taken from the event's anchor date — say a real date if you want to be
  specific (e.g. "rent due 1st aug, monthly"); otherwise it anchors to
  whatever day you typed it on.

## Notes on what was simplified from the design preview

- The editable "Us" title in the header wasn't carried over (it's now a
  fixed title) — a small trade-off for keeping the data model simple. Easy
  to add back later if wanted.
- Badge name/color are shared, editable settings stored in the `people`
  table — either of you changing a color updates it for both.
