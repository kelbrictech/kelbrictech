-- Internal evaluation pass test workflow, independent of real prospects.
-- Additive migration applied to KELBRIC-SHOWROOM Neon.
CREATE TABLE IF NOT EXISTS showroom_evaluation_tests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 app_id text NOT NULL CHECK(app_id IN ('stayvia','healthnote','fitinerary','praktista','creatoready')),
 email text NOT NULL CHECK(email='arjayb.fb@gmail.com'),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sent','revoked')),
 ticket_hash text NOT NULL UNIQUE,
 access_hash text UNIQUE,
 approved_by uuid NOT NULL REFERENCES showroom_staff(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 sent_at timestamptz,
 redeemed_at timestamptz,
 revoked_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS showroom_eval_tests_one_open_by_admin
 ON showroom_evaluation_tests(approved_by) WHERE status IN ('pending','sent');
CREATE INDEX IF NOT EXISTS showroom_eval_tests_recent_idx
 ON showroom_evaluation_tests(approved_by,created_at DESC);
