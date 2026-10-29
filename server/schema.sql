-- KELBRIC-SHOWROOM (Neon PostgreSQL) — additive migration
-- Applied 2026-10-29 to dedicated project little-field-57201189
CREATE TABLE IF NOT EXISTS showroom_passes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 token_hash text NOT NULL UNIQUE CHECK(length(token_hash)=64),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '30 days'),
 last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS showroom_inquiries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 pass_id uuid NOT NULL REFERENCES showroom_passes(id) ON DELETE CASCADE,
 app_id text NOT NULL CHECK(app_id IN ('stayvia','healthnote','fitinerary','praktista','creatoready')),
 profile text NOT NULL CHECK(length(profile) BETWEEN 1 AND 60),
 need text NOT NULL CHECK(length(need) BETWEEN 1 AND 60),
 timeline text NOT NULL CHECK(timeline IN ('urgent','soon','research')),
 email text NOT NULL CHECK(length(email) BETWEEN 3 AND 254),
 message text NOT NULL DEFAULT '' CHECK(length(message)<=2000),
 consent_at timestamptz NOT NULL,
 marketing_opt_in boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','closed'))
);
CREATE INDEX IF NOT EXISTS showroom_inquiries_recent_idx ON showroom_inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS showroom_inquiries_app_idx ON showroom_inquiries(app_id,created_at DESC);
CREATE TABLE IF NOT EXISTS showroom_events (
 id bigserial PRIMARY KEY,
 pass_id uuid NOT NULL REFERENCES showroom_passes(id) ON DELETE CASCADE,
 app_id text NOT NULL CHECK(app_id IN ('stayvia','healthnote','fitinerary','praktista','creatoready')),
 event_type text NOT NULL CHECK(event_type IN ('view','brief','inquiry')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS showroom_events_recent_idx ON showroom_events(created_at DESC);
CREATE TABLE IF NOT EXISTS showroom_magic_links (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 pass_id uuid NOT NULL REFERENCES showroom_passes(id) ON DELETE CASCADE,
 email text NOT NULL,
 token_hash text NOT NULL UNIQUE CHECK(length(token_hash)=64),
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '15 minutes'),
 consumed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS showroom_magic_links_pass_idx ON showroom_magic_links(pass_id,created_at DESC);
CREATE TABLE IF NOT EXISTS showroom_verified_contacts (
 pass_id uuid PRIMARY KEY REFERENCES showroom_passes(id) ON DELETE CASCADE,
 email text NOT NULL,
 verified_at timestamptz NOT NULL DEFAULT now()
);