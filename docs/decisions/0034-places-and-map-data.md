# ADR-0034: Where Places gets addresses and map data

Date: 2027-01-02 · Status: proposed

Context: a place saved from a reel needs a point on the map, for its area, for nearest first and for the in-app map Deon wants. We open Google Maps or Naver for directions, but Google's terms (read 2 Jan) don't allow its place data on another map, or keeping most of it. Claude finds the right listing in a chat; the app has to settle where that is.

Options:

- A) Google's Places API. The best data, but a key, a bill, and rules against storing it or showing it on another map.
- B) OneMap in Singapore, OpenStreetMap elsewhere. Free and made to be stored, with credit. Weaker for small cafes abroad, so the name and address have to be right.
- C) Take the coordinates Claude gives. Nothing to run, but they would come from Google, and could be wrong without anyone noticing.

Decision: B.

- **Singapore:** OneMap's address search, by postal code. It needs a free account: `ONEMAP_EMAIL` and `ONEMAP_PASSWORD`, server only. Each server keeps its token for its three days. Its data is under the Singapore Open Data Licence, which allows copying, with credit.
- **Everywhere else, and when OneMap is not set up or finds nothing:** Nominatim. Its rules are at most one request a second and an app that says who it is; requests wait in line.
- **From Google, only the place's id**, which may be kept, to open the right listing. No coordinates, ratings, photos or reviews.
- **Only an address or a name with its city is sent**, never who asked.
- **Down is normal:** the place is saved without a point and marked unsure, and looked up again when someone edits its address.
- **Areas** come from our own list of centres (`pins-area.entity.ts`), not from either service.

Consequences: credit has to show wherever the data does (the map, PR 6). Hours and closures are what Claude read on the day, with that date beside them. To swap a service, change `src/integrations/places` only.
