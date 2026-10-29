
-- BDM-managed access. Applied to Neon KELBRIC-SHOWROOM on 2026-10-29.
CREATE TABLE IF NOT EXISTS showroom_staff (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text UNIQUE NOT NULL,name text NOT NULL CHECK(length(name) BETWEEN 2 AND 120),password_hash text NOT NULL,role text NOT NULL CHECK(role IN ('admin','bdm','specialist')),active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS showroom_staff_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),staff_id uuid NOT NULL REFERENCES showroom_staff(id) ON DELETE CASCADE,token_hash text UNIQUE NOT NULL,expires_at timestamptz NOT NULL DEFAULT now()+interval '12 hours',created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS showroom_staff_sessions_staff_idx ON showroom_staff_sessions(staff_id,expires_at);
CREATE TABLE IF NOT EXISTS showroom_prospects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),app_id text NOT NULL CHECK(app_id IN ('stayvia','healthnote','fitinerary','praktista','creatoready')),email text NOT NULL,business_name text NOT NULL DEFAULT '',profile text NOT NULL,need text NOT NULL,timeline text NOT NULL CHECK(timeline IN ('urgent','soon','research')),notes text NOT NULL DEFAULT '',consent_at timestamptz NOT NULL DEFAULT now(),marketing_opt_in boolean NOT NULL DEFAULT false,stage text NOT NULL DEFAULT 'new' CHECK(stage IN ('new','contacted','qualified','scheduled','walkthrough_complete','closed_lost')),assigned_staff_id uuid REFERENCES showroom_staff(id) ON DELETE SET NULL,meeting_start timestamptz,meeting_url text,meeting_notes text NOT NULL DEFAULT '',meeting_completed_at timestamptz,prior_inquiry_id uuid UNIQUE REFERENCES showroom_inquiries(id) ON DELETE SET NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS showroom_prospects_stage_idx ON showroom_prospects(stage,created_at DESC);
CREATE INDEX IF NOT EXISTS showroom_prospects_staff_idx ON showroom_prospects(assigned_staff_id,created_at DESC);
CREATE INDEX IF NOT EXISTS showroom_prospects_email_idx ON showroom_prospects(lower(email),created_at DESC);
CREATE TABLE IF NOT EXISTS showroom_evaluations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),prospect_id uuid NOT NULL REFERENCES showroom_prospects(id) ON DELETE CASCADE,app_id text NOT NULL,email text NOT NULL,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sent','revoked')),ticket_hash text NOT NULL UNIQUE,access_hash text UNIQUE,approved_by uuid NOT NULL REFERENCES showroom_staff(id),approved_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,sent_at timestamptz,redeemed_at timestamptz,revoked_at timestamptz);
CREATE INDEX IF NOT EXISTS showroom_evaluations_prospect_idx ON showroom_evaluations(prospect_id,approved_at DESC);
CREATE TABLE IF NOT EXISTS showroom_staff_login_attempts (id bigserial PRIMARY KEY,email text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS showroom_staff_attempt_idx ON showroom_staff_login_attempts(email,created_at DESC);
CREATE TABLE IF NOT EXISTS showroom_bdm_audit (id bigserial PRIMARY KEY,actor_staff_id uuid REFERENCES showroom_staff(id) ON DELETE SET NULL,action text NOT NULL,target_id text,data jsonb NOT NULL DEFAULT '{}'::jsonb,created_at timestamptz NOT NULL DEFAULT now());
INSERT INTO showroom_prospects(app_id,email,profile,need,timeline,notes,consent_at,marketing_opt_in,stage,prior_inquiry_id,created_at,updated_at)
SELECT app_id,email,profile,need,timeline,message,consent_at,marketing_opt_in,
CASE WHEN status='contacted' THEN 'contacted' WHEN status='closed' THEN 'closed_lost' ELSE 'new' END,
id,created_at,created_at
FROM showroom_inquiries ON CONFLICT(prior_inquiry_id) DO NOTHING;
