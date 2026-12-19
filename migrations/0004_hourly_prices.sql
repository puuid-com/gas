-- Station prices are now checked every hour, while snapshots, region_stats and
-- city_stats stay at the 10 AM and 10 PM readings (last_at). This is when the
-- prices were last checked: how far a station's latest price is known to hold.
ALTER TABLE history_meta ADD COLUMN checked_at INTEGER;
UPDATE history_meta SET checked_at = last_at;
