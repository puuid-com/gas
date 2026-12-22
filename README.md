# Gas

Live Quebec gas prices on a map, built for checking from the car.

Data comes from the Régie de l'énergie du Québec's public feed
(`https://regieessencequebec.ca/stations.geojson.gz`, ~2,460 stations,
refreshed every few minutes).

## What it does

- **Map** — every station, coloured by how its price ranks _within its
  administrative region_ (green = cheapest 10 %, red = priciest 10 %). From
  zoom 10 prices appear as pills, larger and filled in for the low prices; when
  they overlap, the cheapest wins. A ★ marks each region's lowest price at
  every zoom.
- **Fuel** — Regular by default; switch to Premium or Diesel.
- **Near me** — locate once to see the cheapest stations within 5 / 10 / 25 km
  and the local median.
- **Drive mode** — starts by itself once you move at car speed (or tap Drive):
  the map turns to face the way you're going, keeps the screen on, and labels
  only the low prices _ahead_ of you. Pan to look around; it recentres on its
  own after a few seconds of driving, or tap Recenter.
- **City** — pick a city in the search bar and only its stations show, on the
  map, in the list and on the cheapest-prices card. Cities come from the feed's
  addresses, with their spellings merged (`src/lib/cities.ts`).
- **List** — every station sorted by price or distance, with search and a
  region filter.
- **Trip** — pick a destination (and optionally a start other than your
  location) to see the cheapest stations within 1 / 2 / 5 km of the driving
  route, coloured against each other, with how far along the trip each one is
  and the real extra driving time to stop there (for the ten cheapest; the
  rest show their straight-line distance off the route). Sort by price or by
  route order. A strip shows the prices over the whole drive. In drive mode the
  card looks all the way to the destination (or a shorter range you pick),
  counts down the distance to stations still ahead and offers to reroute if
  you leave the route. Addresses you navigate to are saved on the device and
  offered again in the search fields.
- **Regions** — each region on one province-wide scale (range, median, lowest
  price) against the Quebec median; tap one to frame it on the map.
- **Directions** — one tap opens the station in Waze; the menu switches to
  Google Maps or Apple Maps. On a trip, Google Maps and Apple Maps get the
  station as a stop on the way to the destination; Waze links take one
  destination, so they go to the station.
- **Price history** — a Worker cron checks every station once an hour and saves
  the prices that moved to D1, with the medians. A year is kept. The history
  page (`/history`, also in the menu and on each station) is about one place at
  a time: Quebec, a region, a city or a station. It opens on the latest price
  and whether it is low, usual or high: where it falls among the prices of the
  past 30 days, each counting for as long as it lasted
  (`src/lib/price-patterns.ts`). Pick a period to see the daily average and
  range, or every check for 7 days. Compare a station with its region or a city
  or region with Quebec, explore the distribution and download daily data or
  individual checks as CSV. Each observed day has equal weight in the period
  statistics, including today so far. The page also shows how many stations
  raised or cut their price, today hour by hour beside the usual, the cheapest
  times of the week, what every station charges
  now, and all the regions with their changes. Places whose prices jump then
  slide back for days also get the current slide beside the previous one.
- **Probably not updated** — a station whose prices haven't changed in 7 days
  (`STALE_DAYS` in `src/lib/history.ts`) is flagged in the list, on its card
  and on the history page, and its low price is no longer highlighted. The feed
  has no per-station timestamp, so this needs the saved history: nothing is
  flagged until a week after the first snapshot.
- French (default) and English, light and dark themes, installable to the home
  screen.

Fuel, view, tab, region, city, selected station and trip endpoints live in the URL, so
any view can be shared or bookmarked. A trip from "your location" keeps that
position out of the URL.

Trips use two free, keyless public services straight from the browser: Komoot's
Photon for place search and the OSRM demo server for driving routes. Both are
fair-use with no uptime guarantee; `src/lib/places.ts` and `src/lib/routing.ts`
are the only files to change to swap providers.

## Stack

TanStack Start (React 19, file routes, Cloudflare Workers), TanStack Query
(feed), Router (URL state), Store (location, map, theme), Table v9 + Virtual
(list), MapLibre GL via react-map-gl with OpenFreeMap basemaps (no API key),
shadcn/ui + Tailwind 4, Paraglide (i18n), Vitest.

The browser fetches the feed directly: it is CDN-cached and CORS-enabled, so
there is no server proxy. Only the history goes through the Worker (TanStack
Start server functions over D1).

## Price history

- `wrangler.jsonc` — the `DB` D1 binding (`gas-history`) and the hourly cron.
  Every run saves the prices that moved and the medians; the two that are 10 AM
  and 10 PM in Quebec (`isReadingHour`) are readings, which also rewrite every
  station and city and delete what is more than a year old (`KEPT_DAYS`). Up to
  December 19, 2026 those two were the only checks.
- `migrations/` — the schema. `stations` has each station's current prices and
  when they last changed, and `price_changes` a row only when they differ from
  the previous check. `snapshots` has one row per reading. `region_stats` has
  the spread per fuel and region at each check, with how many stations raised or
  cut their price since the one before; `city_stats` gets a row between readings
  only when one of the city's stations moved.
- It has to stay within D1's free plan: 100,000 rows written and 5 million read
  a day for the whole account, and 500 MB per database. That is why stations
  are only rewritten between readings when they moved, and why deletes seek by
  key.
- `bun run deploy` applies new migrations before deploying.
- To take a reading outside the schedule (seed a new database, fill a missed
  run), set a Worker secret once with `wrangler secret put SNAPSHOT_TOKEN`,
  then `curl -X POST -H "Authorization: Bearer <token>" https://gas.puuid.com/api/snapshot`.
  Without the secret the endpoint doesn't exist.

## Develop

```bash
bun install
bun run dev        # http://localhost:3000
bun run db:migrate:local  # once, and after adding a migration
bun run cf-typegen        # Worker types, after changing wrangler.jsonc
bun run test       # unit tests (normalization, pricing, geo, history)
bun run lint
bun run build
```

Geolocation needs a secure context. `localhost` works on the desktop; to try
location and drive mode on a phone, deploy (`bun run deploy`) or use an HTTPS
tunnel.

## Layout

- `src/lib/stations.ts` — feed fetch, validation and normalization
- `src/lib/pricing.ts` — regional stats, tiers, nearby/ahead and along-route
  ranking
- `src/lib/geo.ts` — distances, bearings, route indexing and projection
- `src/lib/places.ts`, `src/lib/routing.ts` — place search and driving routes
- `src/lib/history.ts` — staleness rule, region stats, history types
- `src/server/history.ts` — D1 snapshot job and history queries; exposed as
  server functions in `src/lib/history.functions.ts`
- `src/lib/price-patterns.ts` — low or high, daily ranges, jumps and times of
  the week, worked out from the saved prices
- `src/lib/price-analysis.ts` — daily comparisons, descriptive statistics,
  histogram and CSV export
- `src/routes/_site/history.tsx`, `src/components/history/` — the history page
- `src/hooks/use-trip.ts` — the trip in the URL, its route and corridor
- `src/stores/location.ts` — live position, drive mode, follow, radius
- `src/stores/trip.ts` — corridor width, trip start
- `src/components/map/` — MapLibre map, layers, price pills, user marker
- `src/components/` — header, cards, station list, regions view
- `messages/{fr,en}.json` — UI strings

### iPhone price alerts

The hourly job stays independent. The second schedule checks enabled subscriptions every five minutes. Set APNS_KEY (the Apple .p8 PEM), APNS_KID and APNS_TEAM as Wrangler secrets for com.puuid.gas. Never put these values in the repo. GET /api/price-alerts returns 204 for configured credentials or 503 when absent. It does not test device delivery.

PUT and DELETE use a random installation bearer stored in the iOS Keychain. Only its digest is stored in D1 alongside the APNs token, monitored station IDs, settings and price comparisons. IDs can reveal an approximate area. Deleting a subscription removes the record. Inactive subscriptions expire after 90 days. A changed rule set starts a fresh baseline. Local increases require at least three stations and 20% of an area to rise in one hour. The weekly low covers the observed interval since activation or the last summary.
