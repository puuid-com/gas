-- Medians are now saved at every hourly check, not only at 10 AM and 10 PM,
-- with how many stations raised or cut their price since the check before.
-- city_stats gets a row between readings only when one of its stations moved.
ALTER TABLE region_stats ADD COLUMN raised INTEGER NOT NULL DEFAULT 0;
ALTER TABLE region_stats ADD COLUMN cut INTEGER NOT NULL DEFAULT 0;

-- The hours already checked without saving medians: rebuild them from the
-- price each station was posting at the time.
INSERT INTO region_stats (fuel, region, at, count, min, median, mean, max, stale)
WITH hours AS (
  SELECT DISTINCT at FROM price_changes WHERE at NOT IN (SELECT at FROM snapshots)
),
posted AS (
  SELECT h.at, s.region, p.at AS changed_at, p.regular, p.super, p.diesel
  FROM hours h
  CROSS JOIN stations s
  CROSS JOIN price_changes p ON p.station_id = s.id AND p.at = (
    SELECT max(q.at) FROM price_changes q
    WHERE q.station_id = s.id AND q.at <= h.at
  )
  WHERE s.seen_at >= (SELECT last_at FROM history_meta)
),
prices AS (
  SELECT at, region, changed_at, 'regular' AS fuel, regular AS price FROM posted
  UNION ALL SELECT at, region, changed_at, 'super', super FROM posted
  UNION ALL SELECT at, region, changed_at, 'diesel', diesel FROM posted
),
places AS (
  SELECT at, region, changed_at, fuel, price FROM prices WHERE price IS NOT NULL
  UNION ALL
  SELECT at, '', changed_at, fuel, price FROM prices WHERE price IS NOT NULL
),
ranked AS (
  SELECT *,
    row_number() OVER (PARTITION BY at, fuel, region ORDER BY price) AS n,
    count(*) OVER (PARTITION BY at, fuel, region) AS total
  FROM places
)
SELECT fuel, region, at, total, min(price),
  avg(CASE WHEN n IN ((total + 1) / 2, (total + 2) / 2) THEN price END),
  round(avg(price), 2), max(price), sum(at - changed_at >= 7 * 86400)
FROM ranked GROUP BY at, fuel, region;

-- Likewise for the cities with a station that moved in one of those hours.
-- Their ids are the ones src/lib/cities.ts gives: the name without accents,
-- and the region after it when two towns share one.
INSERT INTO city_stats (city, name, fuel, at, min, max, median)
WITH RECURSIVE letters (n, found, plain) AS (
  VALUES
    (1, 'À', 'a'), (2, 'Â', 'a'), (3, 'à', 'a'), (4, 'â', 'a'), (5, 'Ç', 'c'),
    (6, 'ç', 'c'), (7, 'È', 'e'), (8, 'É', 'e'), (9, 'Ê', 'e'), (10, 'Ë', 'e'),
    (11, 'è', 'e'), (12, 'é', 'e'), (13, 'ê', 'e'), (14, 'ë', 'e'), (15, 'Î', 'i'),
    (16, 'Ï', 'i'), (17, 'î', 'i'), (18, 'ï', 'i'), (19, 'Ô', 'o'), (20, 'ô', 'o'),
    (21, 'Ù', 'u'), (22, 'Û', 'u'), (23, 'ù', 'u'), (24, 'û', 'u'), (25, ' ', '-'),
    (26, '''', '-'), (27, '’', '-'), (28, '–', '-'), (29, '&', '-'), (30, '\', '-'),
    (31, '--', '-'), (32, '--', '-'), (33, '-st-', '-saint-'), (34, '-ste-', '-sainte-')
),
slugs (name, slug, n) AS (
  SELECT name, '-' || lower(
    CASE instr(name, ' (') WHEN 0 THEN name
    ELSE substr(name, 1, instr(name, ' (') - 1) END
  ) || '-', 0
  FROM (SELECT city AS name FROM stations UNION SELECT region FROM stations)
  UNION ALL
  SELECT s.name, replace(s.slug, l.found, l.plain), l.n
  FROM slugs s JOIN letters l ON l.n = s.n + 1
),
ids AS MATERIALIZED (
  SELECT name, trim(slug, '-') AS id FROM slugs
  WHERE n = (SELECT max(n) FROM letters)
),
cities AS MATERIALIZED (
  SELECT city, max(name) AS name FROM city_stats
  WHERE at = (SELECT last_at FROM history_meta) GROUP BY city
),
located AS MATERIALIZED (
  SELECT s.id, c.city, c.name
  FROM stations s
  JOIN ids i ON i.name = s.city
  JOIN ids r ON r.name = s.region
  JOIN cities c ON c.city IN (i.id, i.id || '-' || r.id)
  WHERE s.seen_at >= (SELECT last_at FROM history_meta)
),
moved AS MATERIALIZED (
  SELECT DISTINCT p.at, l.city
  FROM price_changes p JOIN located l ON l.id = p.station_id
  WHERE p.at NOT IN (SELECT at FROM snapshots)
),
posted AS (
  SELECT m.at, m.city, l.name, p.regular, p.super, p.diesel
  FROM moved m
  JOIN located l ON l.city = m.city
  JOIN price_changes p ON p.station_id = l.id AND p.at = (
    SELECT max(q.at) FROM price_changes q
    WHERE q.station_id = l.id AND q.at <= m.at
  )
),
prices AS (
  SELECT at, city, name, 'regular' AS fuel, regular AS price FROM posted
  UNION ALL SELECT at, city, name, 'super', super FROM posted
  UNION ALL SELECT at, city, name, 'diesel', diesel FROM posted
),
ranked AS (
  SELECT *,
    row_number() OVER (PARTITION BY at, fuel, city ORDER BY price) AS n,
    count(*) OVER (PARTITION BY at, fuel, city) AS total
  FROM prices WHERE price IS NOT NULL
)
SELECT city, name, fuel, at, min(price), max(price),
  avg(CASE WHEN n IN ((total + 1) / 2, (total + 2) / 2) THEN price END)
FROM ranked GROUP BY at, fuel, city;

-- Every rise and cut so far.
UPDATE region_stats SET raised = moves.raised, cut = moves.cut
FROM (
  WITH moves AS (
    SELECT station_id, at,
      regular - lag(regular) OVER station AS regular,
      super - lag(super) OVER station AS super,
      diesel - lag(diesel) OVER station AS diesel
    FROM price_changes
    WINDOW station AS (PARTITION BY station_id ORDER BY at)
  ),
  fuels AS (
    SELECT station_id, at, 'regular' AS fuel, regular AS move FROM moves
    UNION ALL SELECT station_id, at, 'super', super FROM moves
    UNION ALL SELECT station_id, at, 'diesel', diesel FROM moves
  ),
  places AS (
    SELECT s.region, f.at, f.fuel, f.move
    FROM fuels f JOIN stations s ON s.id = f.station_id WHERE f.move != 0
    UNION ALL
    SELECT '', at, fuel, move FROM fuels WHERE move != 0
  )
  SELECT fuel, region, at, sum(move > 0) AS raised, sum(move < 0) AS cut
  FROM places GROUP BY fuel, region, at
) AS moves
WHERE region_stats.fuel = moves.fuel
  AND region_stats.region = moves.region
  AND region_stats.at = moves.at;
