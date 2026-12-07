/**
 * Sentinel probes for migration-ledger-doctor.ts.
 * Each entry maps a journal tag to the schema artifact it creates.
 *
 * Doctor exit codes:
 *   0 — clean (all sentinels match ledger)
 *   1 — divergence detected
 *   2 — config/connection error
 */
export interface SentinelProbe {
  tag: string;
  kind:
    | "table"
    | "table_absent"
    | "column"
    | "unique_constraint"
    | "function"
    | "trigger"
    | "all";
  target: string;
  table?: string;
  columns?: readonly string[];
  triggerFunction?: string;
  triggerTiming?: "BEFORE" | "AFTER" | "INSTEAD OF";
  triggerLevel?: "ROW" | "STATEMENT";
  triggerEvents?: readonly ("INSERT" | "UPDATE" | "DELETE" | "TRUNCATE")[];
  /** SHA-256 of the whitespace-normalized reviewed trigger-function body. */
  triggerFunctionBodySha256?: string;
  /** Exact PostgreSQL function configuration required by the reviewed function. */
  triggerFunctionConfig?: readonly string[];
  /** Procedural language required by the reviewed trigger function. */
  triggerFunctionLanguage?: string;
  /** Whether the reviewed trigger function must run as its definer. */
  triggerFunctionSecurityDefiner?: boolean;
  /** Child probes that must all be present when this is a composite sentinel. */
  allOf?: readonly SentinelProbe[];
}

export const sentinelProbes: Record<string, SentinelProbe> = {
  "0000_wide_vengeance": {
    tag: "0000_wide_vengeance",
    kind: "table",
    target: "users",
  },
  "0001_thick_santa_claus": {
    tag: "0001_thick_santa_claus",
    kind: "table",
    target: "flashcard_decks",
  },
  "0002_quick_skreet": {
    tag: "0002_quick_skreet",
    kind: "table",
    target: "classroom_students",
  },
  "0003_slow_firebrand": {
    tag: "0003_slow_firebrand",
    kind: "column",
    target: "users.username",
  },
  "0004_sturdy_forge": {
    tag: "0004_sturdy_forge",
    kind: "column",
    target: "users.display_username",
  },
  "0005_codecamp_schema": {
    tag: "0005_codecamp_schema",
    kind: "table",
    target: "codecamp_modules",
  },
  "0006_codecamp_indexes": {
    tag: "0006_codecamp_indexes",
    kind: "table",
    target: "codecamp_lessons",
  },
  "0007_codecamp_repos_reviews": {
    tag: "0007_codecamp_repos_reviews",
    kind: "table",
    target: "codecamp_exercise_repos",
  },
  "0008_codecamp_phase": {
    tag: "0008_codecamp_phase",
    kind: "column",
    target: "codecamp_modules.phase",
  },
  "0009_add_github_username": {
    tag: "0009_add_github_username",
    kind: "column",
    target: "users.github_username",
  },
  "0010_codecamp_uniqueness": {
    tag: "0010_codecamp_uniqueness",
    kind: "table",
    target: "codecamp_exercise_repos",
  },
  "0011_codecamp_webhook_events": {
    tag: "0011_codecamp_webhook_events",
    kind: "table",
    target: "codecamp_webhook_events",
  },
  "0012_codecamp_intern_role": {
    tag: "0012_codecamp_intern_role",
    kind: "table",
    target: "users",
  },
  "0013_prisma_drizzle_schema_unification": {
    tag: "0013_prisma_drizzle_schema_unification",
    kind: "table",
    target: "licenses",
  },
  "0014_users_license_expired_date": {
    tag: "0014_users_license_expired_date",
    kind: "column",
    target: "users.license_id",
  },
  "0015_science_junction_tables": {
    tag: "0015_science_junction_tables",
    kind: "table",
    target: "science_unit_lessons",
  },
  "0016_users_grade_level": {
    tag: "0016_users_grade_level",
    kind: "column",
    target: "users.grade_level",
  },
  "0017_science_school_id": {
    tag: "0017_science_school_id",
    kind: "column",
    target: "gamification_profiles.school_id",
  },
  "0018_audit_events": {
    tag: "0018_audit_events",
    kind: "table",
    target: "audit_events",
  },
  "0019_session_token_hash": {
    tag: "0019_session_token_hash",
    kind: "column",
    target: "sessions.token_hash",
  },
  "0020_sessions_indexes": {
    tag: "0020_sessions_indexes",
    kind: "table",
    target: "sessions",
  },
  "0021_sales_advantage": {
    tag: "0021_sales_advantage",
    kind: "table",
    target: "sales_modules",
  },
  "0022_flowery_black_tarantula": {
    tag: "0022_flowery_black_tarantula",
    kind: "table",
    target: "article_activity_logs",
  },
  "0023_cultured_sunspot": {
    tag: "0023_cultured_sunspot",
    kind: "column",
    target: "sales_roleplay_attempts.audio_storage_key",
  },
  "0024_futuristic_vulture": {
    tag: "0024_futuristic_vulture",
    kind: "table",
    target: "login_attempts",
  },
  "0025_review_jobs": {
    tag: "0025_review_jobs",
    kind: "table",
    target: "review_jobs",
  },
  "0026_game_completions": {
    tag: "0026_game_completions",
    kind: "table",
    target: "game_completions",
  },
  "0027_mastery_persistence": {
    tag: "0027_mastery_persistence",
    kind: "table",
    target: "mastery_commits",
  },
  "0028_mastery_tenant_hardening": {
    tag: "0028_mastery_tenant_hardening",
    kind: "table",
    target: "mastery_cards",
  },
  "0029_activity_sessions": {
    tag: "0029_activity_sessions",
    kind: "table",
    target: "activity_sessions",
  },
  "0030_activity_tutorial_reporting": {
    tag: "0030_activity_tutorial_reporting",
    kind: "table",
    target: "activity_tutorial_reports",
  },
  "0031_tutorial_claim_fencing": {
    tag: "0031_tutorial_claim_fencing",
    kind: "column",
    target: "activity_tutorial_reports.claim_token",
  },
  "0032_tutorial_snapshot_submission_binding": {
    tag: "0032_tutorial_snapshot_submission_binding",
    kind: "column",
    target: "activity_tutorial_repository_states.submission_id",
  },
  "0033_codecamp_curriculum_assignments": {
    tag: "0033_codecamp_curriculum_assignments",
    kind: "table",
    target: "codecamp_curriculum_assignments",
  },
  "0034_codecamp_pr_rubric_evaluation": {
    tag: "0034_codecamp_pr_rubric_evaluation",
    kind: "column",
    target: "codecamp_pr_reviews.rubric_evaluation_json",
  },
  "0035_activity_tutorial_capture_leases": {
    tag: "0035_activity_tutorial_capture_leases",
    kind: "table",
    target: "activity_tutorial_capture_leases",
  },
  "0036_codecamp_mastery_evidence": {
    tag: "0036_codecamp_mastery_evidence",
    kind: "table",
    target: "codecamp_pr_review_attempts",
  },
  "0037_sales_roleplay_attempt_number_unique": {
    tag: "0037_sales_roleplay_attempt_number_unique",
    kind: "table",
    target: "sales_roleplay_attempts",
  },
  "0038_capability_idempotency_records": {
    tag: "0038_capability_idempotency_records",
    kind: "table",
    target: "capability_idempotency_records",
  },
  "0039_sales_progress_activity_timestamp": {
    tag: "0039_sales_progress_activity_timestamp",
    kind: "column",
    target: "sales_progress.updated_at",
  },
  "0040_company_product_principals": {
    tag: "0040_company_product_principals",
    kind: "table",
    target: "company_product_principals",
  },
  "0041_marketing_past_topic_normalized_key": {
    tag: "0041_marketing_past_topic_normalized_key",
    kind: "column",
    target: "past_topics.normalized_key",
  },
  "0042_company_product_principal_local_unique": {
    tag: "0042_company_product_principal_local_unique",
    kind: "unique_constraint",
    target: "company_product_principals_application_local_unique",
    table: "company_product_principals",
    columns: ["application_key", "local_user_id"],
  },
  "0043_codecamp_company_principal_sync": {
    tag: "0043_codecamp_company_principal_sync",
    kind: "function",
    target: "public.sync_codecamp_company_principal(uuid,text,uuid,text,text)",
  },
  "0044_standard_pack_successor_commitments": {
    tag: "0044_standard_pack_successor_commitments",
    kind: "table",
    target: "standard_pack_successor_commitments",
  },
  "0045_standard_pack_successor_admission_receipts": {
    tag: "0045_standard_pack_successor_admission_receipts",
    kind: "table",
    target: "standard_pack_successor_admission_receipts",
  },
  "0046_standard_pack_successor_admission_receipt_integrity": {
    tag: "0046_standard_pack_successor_admission_receipt_integrity",
    kind: "unique_constraint",
    target: "standard_pack_successor_commitments_commitment_candidate_unique",
    table: "standard_pack_successor_commitments",
    columns: ["commitment_digest", "candidate_digest"],
  },
  "0047_fluffy_joshua_kane": {
    tag: "0047_fluffy_joshua_kane",
    kind: "table",
    target: "host_proof_attempts",
  },
  "0048_workbook_publishing": {
    tag: "0048_workbook_publishing",
    kind: "table",
    target: "workbook_drafts",
  },
  "0049_codecamp_exercise_quiz_repair": {
    tag: "0049_codecamp_exercise_quiz_repair",
    kind: "unique_constraint",
    target: "codecamp_lessons_module_order_unique",
    table: "codecamp_lessons",
    columns: ["module_id", "order"],
  },
  "0050_finance_operations_records": {
    tag: "0050_finance_operations_records",
    kind: "function",
    target: "public.finance_records_validate_supersession()",
  },
  "0051_marketing_phase7_audit_and_script": {
    tag: "0051_marketing_phase7_audit_and_script",
    kind: "all",
    target: "marketing_schema_integrity",
    allOf: [
      {
        tag: "0051_marketing_phase7_audit_and_script",
        kind: "column",
        target: "campaigns.created_by",
      },
      {
        tag: "0051_marketing_phase7_audit_and_script",
        kind: "trigger",
        target: "video_projects_updated_at",
        table: "video_projects",
        triggerFunction: "marketing_touch_updated_at",
        triggerTiming: "BEFORE",
        triggerLevel: "ROW",
        triggerEvents: ["UPDATE"],
        triggerFunctionBodySha256:
          "37a6687cead2e980d97b09ae3f5d5a35379f4db24d10b83768421803a8c29a8f",
        triggerFunctionConfig: ["search_path=pg_catalog"],
        triggerFunctionLanguage: "plpgsql",
        triggerFunctionSecurityDefiner: false,
      },
      {
        tag: "0051_marketing_phase7_audit_and_script",
        kind: "trigger",
        target: "video_assets_updated_at",
        table: "video_assets",
        triggerFunction: "marketing_touch_updated_at",
        triggerTiming: "BEFORE",
        triggerLevel: "ROW",
        triggerEvents: ["UPDATE"],
        triggerFunctionBodySha256:
          "37a6687cead2e980d97b09ae3f5d5a35379f4db24d10b83768421803a8c29a8f",
        triggerFunctionConfig: ["search_path=pg_catalog"],
        triggerFunctionLanguage: "plpgsql",
        triggerFunctionSecurityDefiner: false,
      },
    ],
  },
  "0052_durable_jobs": {
    tag: "0052_durable_jobs",
    kind: "all",
    target: "durable_job_security",
    allOf: [
      {
        tag: "0052_durable_jobs",
        kind: "table",
        target: "durable_jobs",
      },
      {
        tag: "0052_durable_jobs",
        kind: "table",
        target: "durable_job_audit_events",
      },
      {
        tag: "0052_durable_jobs",
        kind: "table",
        target: "review_job_adoption_audit_events",
      },
      {
        tag: "0052_durable_jobs",
        kind: "table",
        target: "review_job_durable_bindings",
      },
      {
        tag: "0052_durable_jobs",
        kind: "table",
        target: "review_job_durable_adoption",
      },
      {
        tag: "0052_durable_jobs",
        kind: "table",
        target: "review_job_migration_issues",
      },
      {
        tag: "0052_durable_jobs",
        kind: "trigger",
        target: "durable_job_audit_events_reject_update_delete",
        table: "durable_job_audit_events",
        triggerFunction: "durable_job_reject_audit_mutation",
        triggerTiming: "BEFORE",
        triggerLevel: "ROW",
        triggerEvents: ["UPDATE", "DELETE"],
        triggerFunctionBodySha256:
          "4a0c45e7b67a8518918484ec453f81f6b55e84c3ca95933a711d846cd11e96ae",
        triggerFunctionConfig: ["search_path=pg_catalog"],
        triggerFunctionLanguage: "plpgsql",
        triggerFunctionSecurityDefiner: true,
      },
      {
        tag: "0052_durable_jobs",
        kind: "trigger",
        target: "durable_job_audit_events_reject_truncate",
        table: "durable_job_audit_events",
        triggerFunction: "durable_job_reject_audit_mutation",
        triggerTiming: "BEFORE",
        triggerLevel: "STATEMENT",
        triggerEvents: ["TRUNCATE"],
        triggerFunctionBodySha256:
          "4a0c45e7b67a8518918484ec453f81f6b55e84c3ca95933a711d846cd11e96ae",
        triggerFunctionConfig: ["search_path=pg_catalog"],
        triggerFunctionLanguage: "plpgsql",
        triggerFunctionSecurityDefiner: true,
      },
      {
        tag: "0052_durable_jobs",
        kind: "trigger",
        target: "review_job_adoption_audit_events_reject_update_delete",
        table: "review_job_adoption_audit_events",
        triggerFunction: "durable_job_reject_audit_mutation",
        triggerTiming: "BEFORE",
        triggerLevel: "ROW",
        triggerEvents: ["UPDATE", "DELETE"],
        triggerFunctionBodySha256:
          "4a0c45e7b67a8518918484ec453f81f6b55e84c3ca95933a711d846cd11e96ae",
        triggerFunctionConfig: ["search_path=pg_catalog"],
        triggerFunctionLanguage: "plpgsql",
        triggerFunctionSecurityDefiner: true,
      },
      {
        tag: "0052_durable_jobs",
        kind: "trigger",
        target: "review_job_adoption_audit_events_reject_truncate",
        table: "review_job_adoption_audit_events",
        triggerFunction: "durable_job_reject_audit_mutation",
        triggerTiming: "BEFORE",
        triggerLevel: "STATEMENT",
        triggerEvents: ["TRUNCATE"],
        triggerFunctionBodySha256:
          "4a0c45e7b67a8518918484ec453f81f6b55e84c3ca95933a711d846cd11e96ae",
        triggerFunctionConfig: ["search_path=pg_catalog"],
        triggerFunctionLanguage: "plpgsql",
        triggerFunctionSecurityDefiner: true,
      },
    ],
  },
  "0053_sales_mastery_tenant_mapping": {
    tag: "0053_sales_mastery_tenant_mapping",
    kind: "all",
    target: "sales_mastery_tenant_mappings",
    allOf: [
      {
        tag: "0053_sales_mastery_tenant_mapping",
        kind: "table",
        target: "sales_mastery_tenant_mappings",
      },
      {
        tag: "0053_sales_mastery_tenant_mapping",
        kind: "table",
        target: "sales_mastery_projection_outbox",
      },
      {
        tag: "0053_sales_mastery_tenant_mapping",
        kind: "table",
        target: "sales_mastery_projection_receipts",
      },
    ],
  },
  "0054_chunky_dazzler": {
    tag: "0054_chunky_dazzler",
    kind: "table",
    target: "accounting_submissions",
  },
  "0055_eminent_nuke": {
    tag: "0055_eminent_nuke",
    kind: "table",
    target: "accounting_submission_audit_events",
  },
  "0056_great_clint_barton": {
    tag: "0056_great_clint_barton",
    kind: "all",
    target: "finance_operations_relocated",
    allOf: [
      {
        tag: "0056_great_clint_barton",
        kind: "table",
        target: "accounting_submissions",
      },
      {
        tag: "0056_great_clint_barton",
        kind: "table_absent",
        target: "finance_records",
      },
      {
        tag: "0056_great_clint_barton",
        kind: "table_absent",
        target: "finance_record_success_audit_outbox",
      },
    ],
  },
  "0057_complex_sleeper": {
    tag: "0057_complex_sleeper",
    kind: "column",
    target: "science_attempts.selected_question_ids",
  },
  "0058_acoustic_lady_deathstrike": {
    tag: "0058_acoustic_lady_deathstrike",
    kind: "all",
    target: "student_rpg_progression",
    allOf: [
      {
        tag: "0058_acoustic_lady_deathstrike",
        kind: "table",
        target: "student_cosmetic_unlocks",
      },
      {
        tag: "0058_acoustic_lady_deathstrike",
        kind: "table",
        target: "student_rpg_profiles",
      },
    ],
  },
  "0059_game_challenges": {
    tag: "0059_game_challenges",
    kind: "all",
    target: "game_challenge_definitions",
    allOf: [
      {
        tag: "0059_game_challenges",
        kind: "table",
        target: "game_challenge_definitions",
      },
      {
        tag: "0059_game_challenges",
        kind: "table",
        target: "game_challenge_runs",
      },
      {
        tag: "0059_game_challenges",
        kind: "table",
        target: "game_challenge_contributions",
      },
    ],
  },
  "0060_primary_legacy_id_map": {
    tag: "0060_primary_legacy_id_map",
    kind: "table",
    target: "primary_legacy_id_map",
  },
  "0061_tutor_compat_views": {
    tag: "0061_tutor_compat_views",
    kind: "all",
    target: "tutor_compat.article",
    allOf: [
      "article",
      "multiple_choice_questions",
      "short_answer_questions",
      "sentencs_and_words_for_flashcard",
    ].map((view) => ({
      tag: "0061_tutor_compat_views",
      kind: "table" as const,
      target: `tutor_compat.${view}`,
    })),
  },
  "0062_primary_student_login": {
    tag: "0062_primary_student_login",
    kind: "all",
    target: "primary_class_login_sessions",
    allOf: [
      {
        tag: "0062_primary_student_login",
        kind: "table",
        target: "primary_class_login_sessions",
      },
      {
        tag: "0062_primary_student_login",
        kind: "table",
        target: "primary_student_credentials",
      },
      {
        tag: "0062_primary_student_login",
        kind: "column",
        target: "sessions.auth_strength",
      },
    ],
  },
  "0063_primary_student_login_settings": {
    tag: "0063_primary_student_login_settings",
    kind: "column",
    target: "classrooms.picture_password_enabled",
  },
  "0064_primary_student_session_policy": {
    tag: "0064_primary_student_session_policy",
    kind: "all",
    target: "sessions.idle_timeout_seconds",
    allOf: [
      {
        tag: "0064_primary_student_session_policy",
        kind: "column",
        target: "sessions.idle_timeout_seconds",
      },
      {
        tag: "0064_primary_student_session_policy",
        kind: "column",
        target: "sessions.last_seen_at",
      },
    ],
  },
  "0065_primary_class_books": {
    tag: "0065_primary_class_books",
    kind: "all",
    target: "primary_class_books.current_lesson",
    allOf: [
      { tag: "0065_primary_class_books", kind: "column", target: "primary_class_books.current_lesson" },
      { tag: "0065_primary_class_books", kind: "column", target: "primary_book_lessons.package" },
      { tag: "0065_primary_class_books", kind: "column", target: "primary_student_lesson_steps.app_step" },
    ],
  },
  "0066_primary_avatar_profile": {
    tag: "0066_primary_avatar_profile",
    kind: "column",
    target: "primary_avatar_profile.class_preset",
  },
  "0067_primary_voice": {
    tag: "0067_primary_voice",
    kind: "all",
    target: "primary_voice_sessions.reserved_seconds",
    allOf: [
      { tag: "0067_primary_voice", kind: "column", target: "primary_voice_sessions.reserved_seconds" },
      { tag: "0067_primary_voice", kind: "column", target: "primary_voice_monthly_usage.seconds_used" },
      { tag: "0067_primary_voice", kind: "column", target: "primary_voice_school_settings.enabled" },
    ],
  },
  "0068_primary_avatar_shop": {
    tag: "0068_primary_avatar_shop",
    kind: "all",
    target: "primary_avatar_inventory",
    allOf: [
      { tag: "0068_primary_avatar_shop", kind: "table", target: "primary_avatar_inventory" },
      { tag: "0068_primary_avatar_shop", kind: "table", target: "primary_avatar_loadout" },
      { tag: "0068_primary_avatar_shop", kind: "table", target: "primary_gp_ledger" },
    ],
  },
  "0069_primary_class_quest": {
    tag: "0069_primary_class_quest",
    kind: "all",
    target: "primary_class_quest",
    allOf: [
      { tag: "0069_primary_class_quest", kind: "table", target: "primary_class_quest" },
      { tag: "0069_primary_class_quest", kind: "table", target: "primary_class_quest_heartbeat" },
      { tag: "0069_primary_class_quest", kind: "table", target: "primary_class_quest_power_up" },
    ],
  },
  "0070_primary_objective_tags": {
    tag: "0070_primary_objective_tags",
    kind: "all",
    target: "primary_article_objectives.node_id",
    allOf: [
      { tag: "0070_primary_objective_tags", kind: "column", target: "primary_article_objectives.node_id" },
      { tag: "0070_primary_objective_tags", kind: "column", target: "primary_question_objectives.question_type" },
      { tag: "0070_primary_objective_tags", kind: "column", target: "primary_article_word_nodes.node_id" },
    ],
  },
  "0071_primary_temporary_password": {
    tag: "0071_primary_temporary_password",
    kind: "all",
    target: "accounts.temporary_password_issued_at",
    allOf: [
      { tag: "0071_primary_temporary_password", kind: "column", target: "accounts.temporary_password_issued_at" },
    ],
  },
  "0072_primary_stories": {
    tag: "0072_primary_stories",
    kind: "all",
    target: "stories.image",
    allOf: [
      { tag: "0072_primary_stories", kind: "column", target: "stories.image" },
      { tag: "0072_primary_stories", kind: "column", target: "chapters.image" },
      { tag: "0072_primary_stories", kind: "column", target: "sentencs_and_words_for_flashcard.chapter_id" },
    ],
  },
  "0073_primary_lesson_attempts": {
    tag: "0073_primary_lesson_attempts",
    kind: "all",
    target: "primary_lesson_attempts",
    allOf: [
      { tag: "0073_primary_lesson_attempts", kind: "table", target: "primary_lesson_attempts" },
      { tag: "0073_primary_lesson_attempts", kind: "column", target: "primary_class_book_lessons.run_number" },
      { tag: "0073_primary_lesson_attempts", kind: "column", target: "primary_class_book_lessons.earlier_runs" },
    ],
  },
  "0074_primary_help_events": {
    tag: "0074_primary_help_events",
    kind: "table",
    target: "primary_help_events",
  },
  "0075_xp_game_rankings_created_at": {
    tag: "0075_xp_game_rankings_created_at",
    kind: "column",
    target: "game_rankings.created_at",
  },
  "0076_xp_ledger_activity_type_key": {
    tag: "0076_xp_ledger_activity_type_key",
    kind: "unique_constraint",
    target: "xp_logs_user_activity_unique",
    table: "xp_logs",
    columns: ["user_id", "activity_id", "activity_type"],
  },
};
