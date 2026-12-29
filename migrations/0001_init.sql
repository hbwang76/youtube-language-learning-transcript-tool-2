-- Site tables for Youtube Language Learning Transcript Tool
-- (backend contract 001_init; applied with `wrangler d1 migrations apply DB`).
-- Auth sessions themselves live in the platform kit's shipsite_* tables,
-- created on demand by lib/shipsite-auth.mjs; this file holds the site's own
-- contract tables plus the kit's event sink.

CREATE TABLE IF NOT EXISTS users (
  account_id TEXT PRIMARY KEY,
  email TEXT,
  tier TEXT NOT NULL DEFAULT 'free',
  pack_remaining INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);

CREATE TABLE IF NOT EXISTS usage_counters (
  account_id TEXT PRIMARY KEY,
  ai_explanations_used INTEGER NOT NULL DEFAULT 0,
  period_start TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_usage_period ON usage_counters(period_start);

CREATE TABLE IF NOT EXISTS payments (
  payment_id TEXT PRIMARY KEY,
  account_id TEXT,
  amount_usd REAL,
  status TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS subscriptions (
  account_id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  billing_period TEXT,
  renews_at TEXT
);

CREATE TABLE IF NOT EXISTS library_items (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  sentence TEXT NOT NULL,
  explanation TEXT,
  saved_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_library_account ON library_items(account_id);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message TEXT NOT NULL,
  email TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE TABLE IF NOT EXISTS shipsite_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start_ms INTEGER NOT NULL
);
