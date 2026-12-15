-- The setting `user.change_notifications` is gone from the code, but the
-- column stays in the database for now: migrations run before the new
-- version is live, so the version being replaced (and a rollback) still reads
-- it. A follow-up change drops it with a custom migration once this one is
-- deployed (openspec: remove-change-notifications-switch, design.md,
-- decision 2).
SELECT 1;
