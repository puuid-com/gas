-- Use the map's city IDs, including the region suffix for namesakes.
CREATE TABLE city_stats (
  city TEXT NOT NULL,
  name TEXT NOT NULL,
  fuel TEXT NOT NULL,
  at INTEGER NOT NULL,
  min REAL NOT NULL,
  max REAL NOT NULL,
  median REAL NOT NULL,
  PRIMARY KEY (city, fuel, at)
) WITHOUT ROWID;
