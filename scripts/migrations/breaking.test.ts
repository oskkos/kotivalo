import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { breakingStatements } from './breaking.ts'

/** Applied before this check existed; an applied migration is never edited. */
const LAST_UNCHECKED = 28

describe('Migrations that could break the running version', () => {
  test('finds drops, renames and table rebuilds', () => {
    expect(
      breakingStatements(
        [
          'CREATE TABLE `__new_user` (`id` text);',
          'DROP TABLE `user`;',
          'ALTER TABLE `__new_user` RENAME TO `user`;',
          'ALTER TABLE `user` DROP COLUMN `name`;',
          'drop index `user_idx`;',
        ].join('--> statement-breakpoint\n'),
      ),
    ).toHaveLength(5)
  })

  test('accepts additions, and the words in names, strings and comments', () => {
    expect(
      breakingStatements(
        [
          '-- Will drop the old column later.\nALTER TABLE `user` ADD `dropped_at` integer;',
          "ALTER TABLE `user` ADD `choice` text DEFAULT 'it''s -- drop' NOT NULL;",
          'CREATE INDEX `user_idx` ON `user` (`id`);',
        ].join('--> statement-breakpoint\n'),
      ),
    ).toEqual([])
  })

  test('accepts a statement with a reason, and only that one', () => {
    const sql = [
      '-- breaking-ok: nothing reads the column since #247\nALTER TABLE `user` DROP COLUMN `a`;',
      'ALTER TABLE `user` DROP COLUMN `b`;',
      '-- breaking-ok:\nALTER TABLE `user` DROP COLUMN `c`;',
    ].join('--> statement-breakpoint\n')
    expect(breakingStatements(sql)).toEqual([
      'ALTER TABLE `user` DROP COLUMN `b`;',
      'ALTER TABLE `user` DROP COLUMN `c`;',
    ])
  })

  test('no new migration breaks the running version', () => {
    const found = readdirSync('migrations')
      .filter((file) => file.endsWith('.sql'))
      .filter((file) => Number(file.slice(0, 4)) > LAST_UNCHECKED)
      .flatMap((file) =>
        breakingStatements(readFileSync(`migrations/${file}`, 'utf8')).map(
          (statement) => `${file}: ${statement}`,
        ),
      )
    expect(
      found,
      'The version in production runs against the migrated database until the deploy is done. Drop or rename in a later deploy, or write why it is safe above the statement: -- breaking-ok: <reason>',
    ).toEqual([])
  })
})
