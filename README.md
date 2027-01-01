# Gas

Is it a good time to fill up, and where? Live Quebec gas prices, built for a
phone and for checking from the car.

Data comes from the Régie de l'énergie du Québec's public feed
(`https://regieessencequebec.ca/stations.geojson.gz`, ~2,460 stations,
refreshed every few minutes).

## What it does

Four pages, always within reach: Today, Map, Trip and Stats. What is chosen on
one (fuel, town) carries over to the others.

- **Today** (`/`): one sentence on whether gas is cheap, normal or expensive,
  what to do about it, and a roadside sign with the price of each fuel, live like
  the map's. They
  fade into a map of the cheapest stations, the same as the list under it, with
  the best hours to fill up and the past seven days, each at the same time of day
  as now, beside. Moved by hand, that
  map (`src/components/home/HomeMap.tsx`) shows every other station too. It
  never holds back a scroll: a mouse drags it, but it takes two fingers, or
  Ctrl or ⌘ with the wheel. A click opens the station or the full map, and the
  page says it all without it.
  It opens on the last town picked, else on the one the visitor's network seems
  to be in, else on all of Quebec. A cookie keeps the town so the server can
  draw the page with its prices already in it.
- **Map** (`/map`): the list is whatever the map shows, cheapest first, and
  follows as it moves. The colour of a price, on the map and in the list, is how
  many cents it is from the usual price of those same stations (`tierOf` in
  `src/lib/pricing.ts`). From zoom 10 prices show as tags, and the cheapest wins
  when they overlap; farther out, only each region's lowest price shows. Search
  finds a town, a region, a station, a chain or an address, and Regions compares
  every region's usual price.
- **Near me**: opens around you, wide enough to have a few stations to choose
  from (`nearKm`).
- **Trip**: pick a destination (and optionally a start other than your
  location) to see the cheapest stations within 1 / 2 / 5 km of the driving
  route, with how far along each one is and the real extra driving time to stop
  there (for the ten cheapest; the rest show their distance off the route).
  Addresses you go to are saved on the device and offered again.
- **Drive mode**: starts by itself once you move at car speed (or tap Drive).
  The map turns to face the way you're going, keeps the screen on and labels
  only the low prices _ahead_ of you, with one station to go to and why. On a
  trip it looks all the way to the destination, counts down the distance and
  offers to reroute if you leave the route.
- **Directions**: one tap from any list opens the station in Waze, Google Maps
  or Apple Maps, as set in the settings. On a trip, Google Maps and Apple Maps
  get the station as a stop on the way to the destination; Waze links take one
  destination, so they go to the station.
- **Stats** (`/history`): one place at a time (Quebec, a region, a town or a
  station) and one question per card, each with its answer in a sentence: is it
  high, what did each place charge hour by hour, when does it usually drop,
  where is it going, where is it cheaper. The hours are strips, one row for each
  region, town or station of the place, or for each day of a station, under the
  sun's way through the same hours, worked out on the device. The daily averages, every check and the CSV files are under "numbers". A Worker
  cron checks every station once an hour and saves the prices that moved to D1,
  with the medians; a year is kept. Whether a price is low, usual or high is
  where it falls among those of the past 30 days, each counting for as long as
  it lasted (`src/lib/price-patterns.ts`).
- **Probably not updated**: a station whose prices haven't changed in 7 days
  (`STALE_DAYS` in `src/lib/history.ts`) is flagged and listed last. Its price
  counts in no median, chart or recommendation, unless a place has no other. The
  feed has no per-station timestamp, so this needs the saved history.
- French (default) and English, light and dark, installable to the home screen.

Fuel, view, tab, region, city, selected station and trip endpoints live in the
URL, so any view can be shared or bookmarked. A trip from "your location" keeps that
position out of the URL.

Trips use two free, keyless public services straight from the browser: Komoot's
Photon for place search and the OSRM demo server for driving routes. Both are
fair-use with no uptime guarantee; `src/lib/places.ts` and `src/lib/routing.ts`
are the only code to change to swap providers.

The privacy page (`privacy_web_*` in `messages/`) says what the cookie and the
browser keep and names every outside service: change it whenever that changes.
Cloudflare adds its visit counter and a cookie against bots to the pages it
serves, so check a real visit, not only the code.

## Stack

TanStack Start (React 19, file routes, Cloudflare Workers), TanStack Query
(feed), Router (URL state), Store (location, map, theme), Virtual (long lists),
MapLibre GL via react-map-gl over OpenFreeMap tiles (no API key, styled in
`src/components/map/basemap.ts`), shadcn/ui + Tailwind 4, Paraglide (i18n),
Vitest. The charts are plain SVG (`src/components/charts/`).

The browser fetches the feed directly: it is CDN-cached and CORS-enabled, so
there is no server proxy. MapLibre is most of the map page's weight, so the list
doesn't wait for it: until the map is there, the list is about what it will open
on (`useExpectedView` in `src/components/map/use-map-camera.ts`).

Only the history goes through the Worker (TanStack Start server functions over
D1), which keeps each answer at the edge for up to ten minutes, never past the
next hourly check (`src/server/cache.server.ts`).

The iPhone app calls the functions in `src/lib/history.functions.ts` by their
generated ids, which come from the file and function names: renaming or moving
one breaks the app, and so does removing a field it reads.

## Design

A roadside price sign: big digits with a raised tenth, road-paint yellow for the
one thing to do next, asphalt ink for the rest, white cards on a light page and
one typeface (Radio Canada). The tokens are in `src/styles.css`.

- Say the answer first, in a sentence, then show the picture of it.
- Everyday words: cents and dollars on a fill-up rather than medians and
  percentiles.
- Green and red only ever mean cheap and expensive, never alone: a word, an
  arrow or the number says it too.
- Phones first, with everything reachable by the thumb.
- Light and dark both matter: look at a change in the two. Nothing moves unless
  it tells you something.

Today's road is seen from above, like the map under it. Its traffic is the one
thing that moves for its own sake. The vehicles vary in length, shape and
paint, leaving green and red for each day's price marker from `priceTier`.
They follow the road with CSS alone (`offset-path: shape()`) and stand still
under reduced motion.

`art/vehicles.blend` and `src/assets/vehicles.avif` are the 3D vehicles that
were there before. Only the changelog's pictures of 1.27 to 1.29 use them.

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
  Without the secret the endpoint doesn't exist. Of two checks made at once,
  only the first to finish is saved: if this one fails, run it again.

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

- `src/lib/stations.ts`: feed fetch, validation and normalization
- `src/lib/pricing.ts`: colours, nearby, ahead and along-route ranking
- `src/lib/geo.ts`: distances, bearings, route indexing and projection
- `src/lib/places.ts`, `src/lib/routing.ts`: place search and driving routes
- `src/lib/history.ts`: staleness rule, region stats, history types
- `src/lib/today.ts`: what the front page says, worked out on the server, then
  with the live price in the browser (`src/hooks/use-live-today.ts`)
- `src/lib/price-patterns.ts`: low or high, daily ranges, jumps and times of the
  week, worked out from the saved prices
- `src/lib/price-strips.ts`: the hour-by-hour strips: their order, their colours
  and the days of a station
- `src/lib/sun.ts`: how high the sun is, and when it rises and sets
- `src/lib/price-analysis.ts`: daily comparisons, statistics and CSV export
- `src/server/history.ts`: D1 snapshot job and history queries; exposed as
  server functions in `src/lib/history.functions.ts`
- `src/routes/_site/index.tsx`, `src/components/home/`: the front page
- `src/routes/_site/history.tsx`, `src/components/stats/`: the stats
- `src/routes/map.tsx`, `src/components/map/`: the map, its sheet and its search
- `src/components/stations/`, `trip/`, `drive/`: what the list and sheet show
- `src/components/layout/`: header, tab bar, settings, footer
- `src/hooks/use-trip.ts`: the trip in the URL, its route and corridor
- `src/stores/`: live position and drive mode, preferences, what each tab was on
- `messages/{fr,en}.json`: every word on the site

### iPhone price alerts

The hourly job stays independent. The second schedule checks enabled subscriptions every five minutes, and writes to D1 only when a price it compares moved or a notice goes out. What a notice was about is saved before it's sent, so that no other run sends it again, and put back if sending fails. Set APNS_KEY (the Apple .p8 PEM), APNS_KID and APNS_TEAM as Wrangler secrets for com.puuid.gas. Never put these values in the repo. GET /api/price-alerts returns 204 for configured credentials or 503 when absent. It does not test device delivery.

PUT and DELETE use a random installation bearer stored in the iOS Keychain. Only its digest is stored in D1 alongside the APNs token, monitored station IDs, settings and price comparisons. IDs can reveal an approximate area. Deleting a subscription removes the record. Inactive subscriptions expire after 90 days. A changed rule set starts a fresh baseline. Local increases require at least three stations and 20% of an area to rise in one hour. The weekly low covers the observed interval since activation or the last summary.
