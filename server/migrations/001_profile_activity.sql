BEGIN;
SET LOCAL lock_timeout = '10s';
SELECT pg_advisory_xact_lock(hashtext('wybepd-profile-audit-v1'));

ALTER TABLE users ADD COLUMN IF NOT EXISTS "bannerUrl" TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS profile_audit_rollout (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO profile_audit_rollout DEFAULT VALUES ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS profile_activity (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  private BOOLEAN NOT NULL DEFAULT FALSE,
  happened_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS profile_activity_actor_id ON profile_activity(actor_id, id DESC);

CREATE OR REPLACE FUNCTION record_profile_activity() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  actor TEXT := NULLIF(current_setting('wybepd.actor_id', true), '');
  before_row JSONB := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
  after_row JSONB := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
  row_data JSONB := COALESCE(after_row, before_row);
  old_case JSONB;
  new_case JSONB;
  display_label TEXT := '';
  event_action TEXT := lower(TG_OP);
  is_private BOOLEAN := FALSE;
BEGIN
  IF actor IS NULL OR (TG_OP = 'UPDATE' AND before_row = after_row) THEN RETURN NULL; END IF;
  CASE TG_TABLE_NAME
    WHEN 'case_files' THEN
      old_case := (before_row->>'data')::JSONB;
      new_case := (after_row->>'data')::JSONB;
      display_label := concat_ws(' · ', nullif(coalesce(new_case, old_case)->>'caseId', ''), nullif(coalesce(new_case, old_case)->>'title', ''));
      IF TG_OP = 'UPDATE' THEN
        IF NULLIF(new_case->>'amirApproval', '') IS NOT NULL AND (new_case->>'amirApproval') IS DISTINCT FROM (old_case->>'amirApproval') THEN
          event_action := 'approve';
        ELSIF new_case->>'rejected' = 'true' AND (old_case->>'rejected') IS DISTINCT FROM 'true' THEN
          event_action := 'reject';
        ELSIF NULLIF(new_case->>'issueReport', '') IS NOT NULL AND (new_case->>'issueReport') IS DISTINCT FROM (old_case->>'issueReport') THEN
          event_action := 'report';
        ELSIF (new_case->>'status') IS DISTINCT FROM (old_case->>'status') THEN
          event_action := 'status';
        END IF;
      END IF;
    WHEN 'comments' THEN
      event_action := event_action || '_' || CASE row_data->>'type'
        WHEN 'announcement' THEN 'announcement' WHEN 'like' THEN 'like' ELSE 'comment' END;
      display_label := CASE row_data->>'type'
        WHEN 'announcement' THEN 'Genel duyuru'
        ELSE coalesce((SELECT concat_ws(' ', "firstName", "lastName") FROM users WHERE id = row_data->>'profile_id'), '')
      END;
      IF TG_OP = 'INSERT' AND nullif(btrim(row_data->>'comment'), '') IS NOT NULL THEN
        display_label := concat_ws(' · ', nullif(display_label, ''), row_data->>'comment');
      END IF;
    WHEN 'users' THEN
      display_label := concat_ws(' ', row_data->>'firstName', row_data->>'lastName');
      IF TG_OP = 'UPDATE' THEN
        IF (after_row->>'password') IS DISTINCT FROM (before_row->>'password') THEN
          INSERT INTO profile_activity (actor_id, entity, entity_id, action, private)
          VALUES (actor, TG_TABLE_NAME, row_data->>'id', 'password', TRUE);
        END IF;
        IF (after_row->>'logoUrl') IS DISTINCT FROM (before_row->>'logoUrl') THEN
          INSERT INTO profile_activity (actor_id, entity, entity_id, action)
          VALUES (actor, TG_TABLE_NAME, row_data->>'id', 'photo');
        END IF;
        IF (after_row->>'bannerUrl') IS DISTINCT FROM (before_row->>'bannerUrl') THEN
          INSERT INTO profile_activity (actor_id, entity, entity_id, action)
          VALUES (actor, TG_TABLE_NAME, row_data->>'id', 'banner');
        END IF;
        IF (after_row - 'password' - 'logoUrl' - 'bannerUrl') = (before_row - 'password' - 'logoUrl' - 'bannerUrl') THEN
          RETURN NULL;
        END IF;
      END IF;
      is_private := TRUE;
    WHEN 'roster' THEN display_label := row_data->>'user_name';
    WHEN 'ranks' THEN display_label := row_data->>'name';
    WHEN 'units' THEN display_label := row_data->>'name';
    ELSE display_label := '';
  END CASE;

  INSERT INTO profile_activity (actor_id, entity, entity_id, action, label, private)
  VALUES (actor, TG_TABLE_NAME, row_data->>'id', event_action, left(coalesce(display_label, ''), 180), is_private);
  RETURN NULL;
END;
$$;

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['users', 'ranks', 'units', 'roster', 'slides', 'comments', 'case_files']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS profile_activity_after_write ON %I', table_name);
    EXECUTE format(
      'CREATE TRIGGER profile_activity_after_write AFTER INSERT OR UPDATE OR DELETE ON %I
       FOR EACH ROW EXECUTE FUNCTION record_profile_activity()', table_name
    );
  END LOOP;
END;
$$;
COMMIT;
