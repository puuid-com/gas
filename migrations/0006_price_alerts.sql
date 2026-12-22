-- Device-local subscriptions. Only station IDs leave the phone, never coordinates.
CREATE TABLE price_alerts (
  owner TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  preferences TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT '{}',
  updated INTEGER NOT NULL,
  checked INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX price_alerts_due ON price_alerts(checked);
