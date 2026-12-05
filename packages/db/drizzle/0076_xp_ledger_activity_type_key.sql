-- The XP ledger key becomes (user_id, activity_id, activity_type).
-- The new key is created first, so the table never carries a weaker unique
-- rule. The old key is dropped afterwards in the same transaction.
ALTER TABLE "xp_logs" ADD CONSTRAINT "xp_logs_user_activity_type_unique" UNIQUE("user_id","activity_id","activity_type");--> statement-breakpoint
ALTER TABLE "xp_logs" DROP CONSTRAINT IF EXISTS "xp_logs_user_activity_unique";--> statement-breakpoint
DROP INDEX IF EXISTS "xp_logs_user_activity_unique";--> statement-breakpoint
-- A game completion pays once per completion id, across every game route.
CREATE UNIQUE INDEX "xp_logs_game_activity_unique" ON "xp_logs" USING btree ("user_id","activity_id") WHERE "xp_logs"."activity_id" like 'game:%';--> statement-breakpoint
ALTER TABLE "xp_logs" RENAME CONSTRAINT "xp_logs_user_activity_type_unique" TO "xp_logs_user_activity_unique";
