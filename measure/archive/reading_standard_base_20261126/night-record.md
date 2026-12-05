PM record, copied 2026-12-05

# Reading P5.10 cutover night record (PM), 2026-12-05

- 22:50 dump target-v2.dump sha256 OK (113,693,909 bytes); reading_advantage_v2 absent.
- Step 0: database created; owner change failed first ("must be able to SET ROLE reading-advantage-production": Cloud SQL postgres is not a superuser). Recovery: GRANT role TO postgres, ALTER DATABASE OWNER, REVOKE. Owner reading-advantage-production, pgcrypto 1, postgres membership f.
- Step 4: Monorepo counts equal for all nine content tables; 26 user tables 0 rows; schools 2.
- Step 5: target empty (0 tables); list 1039 of 1041 entries (extensions removed), LIST_OK; pg_restore -j 4 exit 0, empty log, 22:52:13 to 23:19:51.
- Step 6: datacl recorded; ownership block failed at ALTER TABLE OWNER after SET ROLE (transaction rolled back). Recovery: same block without SET ROLE/RESET ROLE (load login owns the tables and holds SET on durable_job_audit_owner): COMMIT. Owners durable_job_audit_owner on both audit tables; privileges t|f; DATACL_SAME; tables 164=164, indexes 404=404, journal 77=77; repo migrate no-op (notices only), journal 77; grant check users 0, INSERT 1, DELETE 1, ROLLBACK.
- Step 7: secrets ra-web-system-admin-password and ra-web-system-demo-password created (random 20 characters, never shown), compute SA accessor; reserved school 27896beb-6c87-5a8a-8d54-711905544f39; admin 326b0105-8880-48b6-add0-252838b55d5f (ADMIN), demo 3146c45e-9593-4328-bc2e-08f0376f5e9e (STUDENT).
- Step 8: traffic pinned 100 % to reading-advantage-web-00794-sdj. Triggers: regional none; global deploy-test disabled, Main (legacy repo reading-advantage, push ^main$, last commit 2026-07-02) armed: DISABLED by the PM (export trigger-main-before.yaml kept; reversible). Deploy by digest: revision reading-advantage-web-00815-hiy, tag mono-494c8b6, 0 %; image digest equal; 20 env names, no AUTH_GOOGLE_*, no FIREBASE_PRIVATE_KEY; max 4; Cloud SQL attached.
- Step 9 (tag URL https://mono-494c8b6---reading-advantage-web-hxamzdhgwa-as.a.run.app): signin 200 (cold 18 s), demo login 200 with cookie, admin login 200, articles 200, article 200, mcq 200, answer 200, game 200 (xp 9), xp-logs 200, rating 200 (xp 10).
- Step 10: 23:28:26 traffic 100 % to reading-advantage-web-00815-hiy; public signin 200 x3 (about 3 s); public demo login 200, articles 200; first minutes on the new revision: 7 requests, all 200, 0 5xx.
- Step 11 rollback stays ready: update-traffic --to-revisions=reading-advantage-web-00794-sdj=100. Legacy database reading_advantage untouched.
