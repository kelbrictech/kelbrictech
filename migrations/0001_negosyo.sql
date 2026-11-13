CREATE TABLE IF NOT EXISTS negosyo_applications (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  business_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','reviewing','approved','declined')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_negosyo_applications_status ON negosyo_applications(status);
CREATE TABLE IF NOT EXISTS negosyo_uploads (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES negosyo_applications(id),
  object_keys_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS negosyo_rate_limits (
  ip_hash TEXT NOT NULL,
  action TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, action)
);
