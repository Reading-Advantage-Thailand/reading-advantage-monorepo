\set ON_ERROR_STOP on
\set VERBOSITY terse
\set SHOW_CONTEXT never
\if :{?repair_manifest}
\else
  \echo 'repair_manifest is required'
  \quit 3
\endif
\if :{?repair_manifest_sha256}
\else
  \echo 'repair_manifest_sha256 is required'
  \quit 3
\endif
\if :{?release_build_id}
\else
  \echo 'release_build_id is required'
  \quit 3
\endif
\if :{?release_commit_sha}
\else
  \echo 'release_commit_sha is required'
  \quit 3
\endif

BEGIN;
\o /dev/null
SELECT set_config(
  'reading_advantage.sales_source_role_repair_manifest',
  :'repair_manifest',
  true
);
SELECT set_config(
  'reading_advantage.sales_source_role_repair_manifest_sha256',
  :'repair_manifest_sha256',
  true
);
SELECT set_config(
  'reading_advantage.sales_source_role_repair_build_id',
  :'release_build_id',
  true
);
SELECT set_config(
  'reading_advantage.sales_source_role_repair_commit_sha',
  :'release_commit_sha',
  true
);
\o

DO $$
DECLARE
  manifest jsonb;
  manifest_sha256 text := current_setting(
    'reading_advantage.sales_source_role_repair_manifest_sha256'
  );
  release_build_id text := current_setting(
    'reading_advantage.sales_source_role_repair_build_id'
  );
  release_commit_sha text := current_setting(
    'reading_advantage.sales_source_role_repair_commit_sha'
  );
  account_id uuid;
  expected_current_role text;
  target_role text;
  mapping_count integer;
  expected_mapping_count integer;
  observed_source_role text;
  completed_audit_count integer;
  affected integer;
BEGIN
  IF manifest_sha256 !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Sales source-role repair manifest digest is invalid';
  END IF;
  IF release_build_id !~
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Sales source-role repair build id is invalid';
  END IF;
  IF release_commit_sha !~ '^[0-9a-f]{40}$' THEN
    RAISE EXCEPTION 'Sales source-role repair commit SHA is invalid';
  END IF;
  BEGIN
    manifest := current_setting(
      'reading_advantage.sales_source_role_repair_manifest'
    )::jsonb;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Sales source-role repair manifest is not valid JSON';
  END;
  IF jsonb_typeof(manifest) <> 'object'
    OR manifest - ARRAY[
      'accountId', 'expectedCurrentRole', 'targetRole'
    ]::text[] <> '{}'::jsonb
    OR NOT (
      manifest ? 'accountId'
      AND manifest ? 'expectedCurrentRole'
      AND manifest ? 'targetRole'
    ) THEN
    RAISE EXCEPTION 'Sales source-role repair manifest shape is invalid';
  END IF;

  BEGIN
    account_id := (manifest->>'accountId')::uuid;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Sales source-role repair manifest account is invalid';
  END;
  expected_current_role := manifest->>'expectedCurrentRole';
  target_role := manifest->>'targetRole';
  IF expected_current_role NOT IN ('SALES_REP', 'SALES_ADMIN')
    OR target_role NOT IN ('INTERN', 'STUDENT', 'TEACHER', 'ADMIN') THEN
    RAISE EXCEPTION 'Sales source-role repair manifest roles are invalid';
  END IF;

  SELECT
    count(*)::integer,
    count(*) FILTER (
      WHERE mapping.local_user_id = 'sales:' || account_id::text
    )::integer
    INTO mapping_count, expected_mapping_count
    FROM company_product_principals mapping
   WHERE mapping.application_key = 'sales'
     AND mapping.company_account_id = account_id;
  IF mapping_count <> 1 OR expected_mapping_count <> 1 THEN
    RAISE EXCEPTION 'Sales source-role repair mapping mismatch';
  END IF;

  SELECT role::text
    INTO observed_source_role
    FROM users
   WHERE id = account_id::text
   FOR UPDATE;
  IF observed_source_role IS NULL THEN
    RAISE EXCEPTION 'Sales source-role repair source row is absent';
  END IF;
  IF observed_source_role = target_role THEN
    SELECT count(*)::integer
      INTO completed_audit_count
      FROM audit_events
     WHERE id = 'sales-source-role-repair:' || account_id::text
       AND actor_user_id IS NULL
       AND actor_role = 'SYSTEM'
       AND action = 'sales:legacy_source_role_repaired'
       AND target_type = 'user'
       AND target_id = account_id::text
       AND metadata = jsonb_build_object(
         'applicationKey', 'sales',
         'expectedCurrentRole', expected_current_role,
         'targetRole', target_role,
         'source', 'cloud-build-repair-manifest',
         'manifestSha256', manifest_sha256,
         'releaseBuildId', metadata->>'releaseBuildId',
         'releaseCommitSha', metadata->>'releaseCommitSha'
       )
       AND metadata->>'releaseBuildId' ~
         '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       AND metadata->>'releaseCommitSha' ~ '^[0-9a-f]{40}$';
    IF completed_audit_count = 1 THEN
      RETURN;
    END IF;
    RAISE EXCEPTION
      'Sales source-role repair completed evidence mismatch';
  END IF;
  IF observed_source_role <> expected_current_role THEN
    RAISE EXCEPTION 'Sales source-role repair current role mismatch';
  END IF;

  UPDATE users
     SET role = target_role::role,
         updated_at = now()
   WHERE id = account_id::text
     AND role::text = expected_current_role;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 1 THEN
    RAISE EXCEPTION 'Sales source-role repair did not update exactly one row';
  END IF;

  INSERT INTO audit_events (
    id, actor_user_id, actor_role, action, target_type, target_id, metadata
  ) VALUES (
    'sales-source-role-repair:' || account_id::text,
    NULL,
    'SYSTEM',
    'sales:legacy_source_role_repaired',
    'user',
    account_id::text,
    jsonb_build_object(
      'applicationKey', 'sales',
      'expectedCurrentRole', expected_current_role,
      'targetRole', target_role,
      'source', 'cloud-build-repair-manifest',
      'manifestSha256', manifest_sha256,
      'releaseBuildId', release_build_id,
      'releaseCommitSha', release_commit_sha
    )
  );
END
$$;

COMMIT;
