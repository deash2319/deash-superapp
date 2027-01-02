# Hub context

What Our Hub and every mini-app share for one request (ADR-0015): who is asking, the household's
members (names and colours), and how the asker sees each app: light or dark, and the colours they picked.

## Reading it
- Server: `getHubContext()` in `hub-context.queries.ts`. Cached per request with React `cache`,
  so the hub and an app's layout read it once. It takes who and which household from
  `getViewer()` (`src/lib/auth/viewer.ts`), then reads `core.profiles` and the asker's
  `core.user_app_prefs` rows in parallel. Null when nobody is signed in, they have no household,
  or a read failed: it never stops an app from opening.
- Client: `AppFrame` (`src/lib/ui/app-frame.tsx`) puts it in `<HubContextProvider>`; screens read
  it with `useHubContext()`. Apps use it for people's names and colours instead of reading members
  again.
- Greeting: `getHubGreeting()` gives the names for the hub's greeting and for Ask. Someone signed
  in but in no household is still greeted by their own name.

## Phone time zone
`src/lib/time-zone/`: the root layout's `timeZoneBootScript()` saves the phone's zone in the `tz`
cookie; `getPhoneTimeZone()` reads it on the server (null on a first visit or an unknown zone).
Apps whose first screen depends on "today" return null from their start loader without it, and
load from the browser as before.
