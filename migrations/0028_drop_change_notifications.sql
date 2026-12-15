-- The old change notifications setting. Nothing has read or written the
-- column since migration 0027's version went live, so it can go now (#248).
ALTER TABLE `user` DROP COLUMN `change_notifications`;
