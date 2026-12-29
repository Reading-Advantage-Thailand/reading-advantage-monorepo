\set ON_ERROR_STOP on
\if :{?probe_owner}
\else
  \echo 'probe_owner is required'
  \quit 3
\endif

SELECT set_config('reading_advantage.sales_runtime_probe_owner', :'probe_owner', false);

DO $$
DECLARE
  owner text := current_setting('reading_advantage.sales_runtime_probe_owner');
  source_id text := md5('source:' || owner)::uuid::text;
  local_id text := 'sales:' || source_id;
  probe_organization_id uuid := md5('organization:' || owner)::uuid;
BEGIN
  IF owner !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'probe_owner must be a lowercase UUID';
  END IF;
  IF EXISTS (
    SELECT 1 FROM users
     WHERE id IN (source_id, local_id)
        OR username IN (
          '__sales_probe_source__:' || owner,
          '__sales_probe_local__:' || owner
        )
        OR display_username IN (
          '__sales_probe_source__:' || owner,
          '__sales_probe_local__:' || owner
        )
  ) OR EXISTS (
    SELECT 1 FROM company_product_principals mapping
     WHERE mapping.application_key = 'sales'
       AND (
         mapping.company_account_id = source_id::uuid
         OR mapping.organization_id = probe_organization_id
       )
  ) OR EXISTS (
    SELECT 1 FROM accounts WHERE id = '__sales_probe_account__:' || owner
  ) THEN
    RAISE EXCEPTION 'Sales runtime probe ownership collision';
  END IF;
END
$$;

BEGIN;
INSERT INTO users (
  id, username, display_username, name, role, school_id, cefr_level
)
SELECT
  md5('source:' || :'probe_owner')::uuid::text,
  '__sales_probe_source__:' || :'probe_owner',
  '__sales_probe_source__:' || :'probe_owner',
  'Sales runtime probe source',
  'ADMIN',
  NULL,
  'N/A';
INSERT INTO users (
  id, username, display_username, name, role, school_id, cefr_level
)
SELECT
  'sales:' || md5('source:' || :'probe_owner')::uuid::text,
  '__sales_probe_local__:' || :'probe_owner',
  '__sales_probe_local__:' || :'probe_owner',
  'Sales runtime probe local',
  'SALES_REP',
  NULL,
  'N/A';
INSERT INTO company_product_principals (
  organization_id, organization_key, company_account_id, application_key,
  local_user_id, role_key
)
SELECT
  md5('organization:' || :'probe_owner')::uuid,
  'internal-company',
  md5('source:' || :'probe_owner')::uuid,
  'sales',
  'sales:' || md5('source:' || :'probe_owner')::uuid::text,
  'SALES_REP';
INSERT INTO accounts (id, user_id, provider_id, password)
SELECT
  '__sales_probe_account__:' || :'probe_owner',
  md5('source:' || :'probe_owner')::uuid::text,
  'credential',
  '$argon2id$probe-only';
COMMIT;
