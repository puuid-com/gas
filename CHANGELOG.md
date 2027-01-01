# Changelog

## [1.34.4] - 2027-01-01

### Fixed

- A price alert on iPhone no longer arrives again when saving it fails or two checks overlap.
- Searching for a station with a very long word or a pasted link finds nothing instead of showing an error.
- Two price checks at the same moment no longer count the same price changes twice in the history.

## [1.34.3] - 2027-01-01

### Changed

- The check each release goes through lets new puuid.com sites start at 0.1.0. Nothing changes on this site.

## [1.34.2] - 2026-12-26

### Changed

- See what Gas for iPhone 2.1 does with your commute: if you turn on its alerts, we receive the stations between home and work, never your addresses.
- The privacy page also covers the Apple Maps picture on a station's page, and explains that Gas no longer tracks fill-ups.

## [1.34.1] - 2026-12-26

### Fixed

- The cars on Today's road keep driving when you tap a day's price. They used to stop until you closed it.

## [1.34.0] - 2026-12-26

### Changed

- The sign on Today only shows the time and the price. "Typical price" and the lowest price in town are gone: the map and the list show the cheapest stations.

### Fixed

- The day and the time on the sign stay on one line, even from 10 a.m. on.

## [1.33.0] - 2026-12-26

### Changed

- The sign on Today shows the typical price right now, like the map under it. It used to wait for the next hourly check.
- Whether it's a good time to fill up is judged by that live price too, and so are today's spot on the road and the change over a week.

## [1.32.1] - 2026-12-26

### Fixed

- Stations marked "Probably not updated" no longer count in the typical price of a town, a region or Quebec, starting with the next hourly check.
- In Stats, they no longer count in what stations charge now, or in the colours of the hourly strips.
- A town where every station is marked still shows its last known price.

## [1.32.0] - 2026-12-26

### Changed

- The best time to fill up is now a range, like 5 p.m. to midnight, coloured green on the chart. It used to be a single hour.
- The sign on Today says its price is the typical one, with the lowest price in town under it.
- The road on Today compares each day at the same time as now. A day no longer looks cheap only because its price dropped earlier.

### Fixed

- Today tells you to wait for tonight when gas usually gets cheaper by midnight. It used to say to fill up whenever you like.
- The savings from waiting are counted from the current time of day, not from the most expensive hour.

## [1.31.2] - 2026-12-25

### Fixed

- The packages the site is built with are up to date, without any known critical or high severity vulnerabilities.

## [1.31.1] - 2026-12-25

### Fixed

- The framework behind Gas is up to date, which fixes a known flaw that could let a crafted link run code on the page.

### Changed

- The automatic checks on each release can only read the site's code, so a compromised tool can't change it.
- The site's texts are now built with a fixed, verified tool instead of one downloaded again from another server each time.

## [1.31.0] - 2026-12-25

### Changed

- Eight kinds of vehicles now share the road on Today. Look for racing stripes, an orange pickup with an open bed, a two-tone camper and a delivery truck.

## [1.30.0] - 2026-12-25

### Changed

- The road on Today is now seen from above, like the map under it. Black, white and gray cars drive along it both ways, with their headlights on in the dark theme.
- A coloured dot beside the road marks each day: green when gas was cheap, gray when it was usual and red when it was expensive. Press it for that day's hourly prices.
- The cartoon vehicles are gone. The traffic stops while you check a day, and stays still if you prefer reduced motion.

## [1.29.0] - 2026-12-25

### Changed

- Vehicles on Today keep their natural shadow when you hover over them or open a day's prices. The white glow is gone.

## [1.28.0] - 2026-12-25

### Changed

- On Today, the yellow dashes slide past and the vehicles bob gently under each day's price.
- The road pauses while you check a day's hourly prices and stays still if you prefer reduced motion.

## [1.27.0] - 2026-12-25

### Changed

- On Today, little 3D vehicles mark each day's price on the road. Green means cheap, yellow means usual and red means expensive.
- Refresh to see a new mix of sports cars, pickups, trucks and more. Tap any vehicle for that day's hourly prices.

## [1.26.1] - 2026-12-25

### Fixed

- The map on Today no longer goes missing when the site has just been updated. The page reloads by itself, once, to get the new version.
- Settings and the place searches do the same, instead of showing an error.

## [1.26.0] - 2026-12-25

### Added

- Press a day on the road on Today to see its price hour by hour, with the hour it was cheapest and how it compares with today.

## [1.25.1] - 2026-12-25

### Fixed

- Nothing covers the bottom of the map on Today anymore. The map goes down to the edge of your screen, and the cheapest stations start right under it when you scroll.

## [1.25.0] - 2026-12-25

### Changed

- The map on Today fills the rest of your screen, so you see more streets and more prices without zooming.
- Scroll down for the cheapest stations and when to fill up. Their titles show at the bottom of the map.

## [1.24.2] - 2026-12-25

### Fixed

- The road on Today shows its prices right after an update. For up to 10 minutes after the last one, it could be empty.

## [1.24.1] - 2026-12-25

### Changed

- Tidied up how the road on Today is worked out. It looks and works the same.

## [1.24.0] - 2026-12-25

### Added

- See the past week of prices as soon as you open the site. They're on a road that climbs and drops with the price, with each day's price written above it.
- Spot the cheap days at a glance: green stops were cheap for your area, red ones expensive.

### Changed

- Today shows one fuel at a time, starting with regular. Pick Premium or Diesel beside your town, and every page remembers it.
- The map on Today runs the full width of the page, under the road, and no longer fades into the sky.
- The road replaces the card with the past 7 days. Each day's lowest and highest prices are still in Stats, a tap away under "When to fill up".

## [1.23.1] - 2026-12-25

### Changed

- Moving the map on Today asks slightly less of your device when it shows every station.

## [1.23.0] - 2026-12-25

### Added

- Move the map on Today to look around: drag it with a mouse, or use two fingers on a phone. Every station shows its price as you go, and one button brings you back.
- Zoom that map with its buttons, a pinch, or Ctrl or ⌘ and the scroll wheel. Scrolling the page still works over it.

### Changed

- Open the full map on what you were looking at: click the map on Today after moving it.
- The map on Today blends into the sky gradually, with no visible edge in dark mode.

## [1.22.0] - 2026-12-25

### Added

- See the cheapest stations on a map as soon as you open the site. It's centred on you, or on the town you picked, and shows the same stations as the list under it.
- Tap a price on that map to open its station, or anywhere else to open the full map.

### Changed

- The price sign on Today now lies flat, with the three fuels side by side, to make room for the map. The change since yesterday is under the fuel you pick.

## [1.21.1] - 2026-12-24

### Changed

- See what Gas for iPhone does with your fill-ups and discounts: it saves them on your phone, and we never receive them. The privacy page also covers the last station you got directions to.

## [1.21.0] - 2026-12-24

### Changed

- See nearby stations sooner on your phone. Today has a shorter roadside sign with a check by your fuel and ¢/L beside every price.
- Spot the cheapest stop in the list on Today, the map or your trip. Longer addresses get a second line.
- Compare the current price with the past day, week and month in a more compact Stats view.

## [1.20.0] - 2026-12-24

### Added

- See the sun rise and set over the prices in Stats. The strips now start with the sky at each hour, dark at night and light by day, with the times of sunrise and sunset.
- Compare any price with the daylight. Two marks across every strip show when the sun came up and went down there, and the sun follows the hour you pick.

## [1.19.0] - 2026-12-24

### Added

- See what every station in your town charged at each hour of the past 24 or 48. Stats now has a strip for each station, with every price written on it for as long as it lasted.
- Compare towns and regions the same way. A region shows a strip for each town, and all of Quebec one for each region. Click a name to open it.
- See when a station drops its price. Its page has a strip for each of the past days, from midnight to midnight, with the lowest price of the day.
- Slide over the strips to read every price at the same hour.

### Changed

- The strips replace the chart of today's prices in Stats. That one is still on the front page.

## [1.18.1] - 2026-12-22

### Changed

- See what Gas for iPhone does with your home and work addresses: it saves them on your phone, not on our server. The privacy page also lists recent places and says what widgets use.

## [1.18.0] - 2026-12-22

### Added

- See what this website remembers about you and which services it uses. The privacy page now covers the site as well as the iPhone app.

## [1.17.1] - 2026-12-22

### Fixed

- Ayer's Cliff and other towns with an apostrophe or accent are written properly on the front page and in Stats too, not only on the map.

## [1.17.0] - 2026-12-22

### Added

- See right away if it's a good time to fill up. The front page says whether gas is cheap, normal or expensive in your town, and what to do about it.
- Know when to go: the front page shows the hour prices usually drop, and how the past seven days went.
- Go straight to a station: rows on the front page, the map and a trip have a directions button. The front page also says what you'd save on a fill-up.

### Changed

- The whole site has a new look, with big prices that are easy to read on a phone. Today, Map, Trip and Stats are always at the bottom of the screen, or at the top on a computer.
- Stats now fit on a phone and speak plainly. Each card answers one question: is it high, when does it drop, where is it heading and where is it cheaper.
- Pages open faster, above all on a slow connection. On the map, prices show up without waiting for the map itself.
- On the map, the list shows the stations you're looking at, cheapest first, and follows as you move around.
- A price's colour now says how many cents it is from the usual price around it, instead of how it ranks in its region.
- Near me finds the right distance by itself, so there's no radius to choose. On a computer, the list always stays beside the map.
- Your directions app, Costco stations, language and dark mode are together in Settings, on every page.

### Fixed

- Town names that came in capital letters now read like the others.

## [1.16.0] - 2026-12-22

### Added

- Find iPhone help in English and French, including how to set up widgets, stop price alerts and manage your location data.

## [1.15.2] - 2026-12-21

### Fixed

- Fixed an issue that prevented price alerts from reaching your iPhone even after you enabled them.

## [1.15.1] - 2026-12-21

### Fixed

- Price alerts can reach you sooner when several people are watching the same price change.

## [1.15.0] - 2026-12-21

### Added

- In Gas for iPhone, opt in to price drops, target prices, local deals, rising prices, 30-day lows and weekly summaries for saved stations and areas.
- Set quiet hours and choose how often to receive price alerts. You can turn alerts off without losing your favorites.

## [1.14.0] - 2026-12-20

### Changed

- The map, station list and trip cards now leave room for prices and directions as they load, so the controls stay put.
- Keep reading price history while a new place, fuel or date range loads. Charts fill in without replacing the page.

## [1.13.0] - 2026-12-20

### Added

- See how often a station beat its region's median, by how much and what the difference means on 50 L. Compare a city or region with Quebec the same way.
- Explore the distribution of daily prices, with the mean, median, middle 50% and standard deviation for the dates you choose.
- Download daily prices, reference prices, gaps and check counts as a CSV, or export individual checks when available for the whole period.

### Changed

- Price history puts the trend beside the numbers. Follow the daily average inside each day's low-to-high range, or pick 7 days to see every check.

## [1.12.0] - 2026-12-20

### Changed

- See where the price sits on one simple scale, from the lowest to the highest of the past 30 days, instead of a bar chart that was hard to read.
- See how far the price is from the typical one, and what that comes to on 50 L.
- The lowest and highest prices show the last day they were charged.

## [1.11.0] - 2026-12-20

### Added

- See at a glance whether gas is low, usual or expensive right now, and where the price sits among everything charged over the past 30 days.
- See how the price moved in 24 hours, 7 days and 30 days, with the cheapest time of day or the latest jump.
- Follow today's price hour by hour, next to yesterday's and what each hour is usually like.
- See what every station in a region or city charges right now, with the cheapest ones listed.
- Where prices jump and then slide for days, compare the current slide with the previous one.
- See how many stations raised or cut their price each day.

### Changed

- Region and city prices now update every hour. They used to wait for 10 a.m. and 10 p.m., so a morning jump could show up hours late.
- The price chart shows each day's lowest to highest price, coloured by low, usual and high, with the big jumps marked.
- The region table shows each region's price now, its past month and its changes, cheapest first.

## [1.10.1] - 2026-12-19

### Fixed

- Refreshing the homepage no longer makes the headline, language menu and photo flicker.

## [1.10.0] - 2026-12-19

### Added

- Find nearby stations, plan a fuel stop along your route or explore price history from the new homepage. Saved map links still open directly.

## [1.9.0] - 2026-12-19

### Changed

- See every price a station posts, checked each hour instead of twice a day: when it went up, when it dropped and how long it lasted. Earlier history keeps its 10 a.m. and 10 p.m. prices.
- A station's page shows its price as of the last hour, and compares it with the same hour on other days.
- Price history now goes back one year at most. Links to all of the history open the past year.

## [1.8.0] - 2026-12-19

### Added

- See when to fill up: how each day's 10 a.m. and 10 p.m. prices compare with the week's average, with the cheapest and most expensive times picked out.
- See whether today's price is low, usual or high for the period, what waiting until 10 p.m. usually saves, and what that comes to on 50 L.

### Changed

- Price history draws the 10 a.m. and 10 p.m. prices as two lines, so the trend no longer hides behind the daily rise and fall. Open the numbers under the chart for a day-by-day table.
- Pick a region, city or station from one search. The whole page is then about that place, including how it compares with the Quebec median, or a station with its region's.
- Compare regions in one table, with their morning and evening prices on the same scale. Changes compare readings from the same time of day.
- City price history goes back to November 17, like regions and stations.

## [1.7.0] - 2026-12-19

### Changed

- Read a station’s pump price on its own, or switch to its difference from the regional median at each reading. See how often the station was cheaper during the selected period.

## [1.6.0] - 2026-12-19

### Added

- Find a city in Price history to compare its median with Quebec’s. City history starts with the first twice-daily snapshot after this release.
- Show the range from the cheapest to the most expensive station at each snapshot for a city, region or all of Quebec.

### Changed

- Station and median charts now mark the latest observation and list the period’s low and high with their dates.

## [1.5.1] - 2026-12-18

### Fixed

- Drive mode now recommends driving on when a station ahead saves at least 2¢/L, even if a closer station saves only 1¢/L.
- Expanding a numbered changelog list that starts at zero now continues with the correct number.

## [1.5.0] - 2026-12-13

### Changed

- Plein is now called Gas, matching its address, with a new G icon. Your settings, saved places and links work as before.

## [1.4.0] - 2026-12-13

### Changed

- Read prices like a gas station sign, with the last digit raised. The highlighted price on the map and the stop card show how far it sits above or below the median for the same fuel.
- In Drive mode, compare your stop with the stations ahead. On desktop, see the difference from the median beside each station as you filter the list.

## [1.3.0] - 2026-12-13

### Changed

- Drive mode puts one recommended stop, its distance, price and directions up front. Expand the panel to compare alternatives. Turn your phone sideways to put the stop beside the map.
- The phone map shows the cheapest station in large type and gives the fuel selector and Drive button more room.
- On desktop, compare all three fuels side by side, see the low, median and high prices for your results, and keep the map visible while checking a station against its region.

## [1.2.0] - 2026-12-13

### Added

- Search for a city in the bar at the top of the map and pick it to see only that city's stations: on the map, in the list and in the cheapest-prices card. Clear the search to see every station again.
- The chosen city is part of the address, so you can bookmark or share a link to your city's prices.

## [1.1.1] - 2026-12-05

### Changed

- Lint rules, tests and git hooks now check the conventions every puuid.com site shares.

## [1.1.0] - 2026-11-18

### Changed

- The language is part of the address: French pages stay where they were, English pages are under /en (gas.puuid.com/en/history), so a shared link opens in the language it was shared in.
- If you had picked English before, your first visit takes you to the English address once.

## [1.0.1] - 2026-11-18

### Fixed

- In dark mode, the selected fuel on the map is filled and readable again instead of showing as a blank box.

## [1.0.0] - 2026-11-18

### Added

- A changelog page, opened from the version number at the bottom of the station list, in the menu, and in the footer of the price history page.

### Changed

- The price history page has the header and footer every puuid.com site shares: Plein's mark and name, links to the price history and the changelog, the language menu and a button back to the map, with the copyright, source code and version at the bottom.
- Buttons, inputs, menus and dialogs have rounded corners, like the other puuid.com sites.
- gas.puuid.com is the site's address; gas.odeschenes.dev now redirects there.
