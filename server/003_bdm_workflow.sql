-- Additive KELBRIC showroom BDM workflow (applied 2026-10-29)
ALTER TABLE showroom_prospects ADD COLUMN IF NOT EXISTS contact_email_sent_at timestamptz;
ALTER TABLE showroom_prospects ADD COLUMN IF NOT EXISTS meeting_invitation_sent_at timestamptz;
ALTER TABLE showroom_prospects ADD COLUMN IF NOT EXISTS next_followup_at timestamptz;
ALTER TABLE showroom_prospects ADD COLUMN IF NOT EXISTS followup_notes text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS showroom_outreach (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),prospect_id uuid NOT NULL REFERENCES showroom_prospects(id) ON DELETE CASCADE,actor_staff_id uuid NOT NULL REFERENCES showroom_staff(id),kind text NOT NULL CHECK(kind IN ('intro','meeting')),dedupe_key text NOT NULL,status text NOT NULL DEFAULT 'sending' CHECK(status IN ('sending','sent','uncertain')),created_at timestamptz NOT NULL DEFAULT now(),sent_at timestamptz,UNIQUE(prospect_id,kind,dedupe_key));
CREATE INDEX IF NOT EXISTS showroom_outreach_prospect_idx ON showroom_outreach(prospect_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS showroom_evaluations_one_open_per_prospect ON showroom_evaluations(prospect_id) WHERE status IN ('pending','sent');