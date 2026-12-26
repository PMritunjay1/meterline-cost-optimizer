CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  snapshot TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS leads (
  report_id TEXT NOT NULL REFERENCES reports(id),
  email TEXT NOT NULL,
  company TEXT NOT NULL,
  role TEXT NOT NULL,
  spend_band TEXT NOT NULL,
  wants_alerts INTEGER NOT NULL DEFAULT 0,
  wants_call INTEGER NOT NULL DEFAULT 0,
  email_sent INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (report_id, email)
);
CREATE TABLE IF NOT EXISTS quotas (
  bucket TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (bucket, window_start)
);
CREATE INDEX IF NOT EXISTS quotas_by_window ON quotas(window_start);
