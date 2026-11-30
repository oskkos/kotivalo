import { DatabaseSync } from 'node:sqlite'
import { describe, expect, test } from 'vitest'
import { orderDump, splitStatements } from './order-dump.ts'

// The shape D1 exports: a referring table and its rows before the table it
// refers to.
const dump = [
  'PRAGMA defer_foreign_keys=TRUE;',
  'CREATE TABLE `session` (',
  '\t`id` text PRIMARY KEY NOT NULL,',
  '\t`user_id` text NOT NULL REFERENCES `user`(`id`) ON DELETE cascade',
  ');',
  `INSERT INTO "session" ("id","user_id") VALUES('s1','u1');`,
  'CREATE TABLE `user` (`id` text PRIMARY KEY NOT NULL, `name` text);',
  `INSERT INTO "user" ("id","name") VALUES('u1','O''Brien; ''x''');`,
  `INSERT INTO "user" ("id","name") VALUES('u2','two`,
  `lines;');`,
  'CREATE INDEX `session_user_idx` ON `session` (`user_id`);',
].join('\n')

describe('splitStatements', () => {
  test('ends a statement only outside strings', () => {
    const statements = splitStatements(dump)
    expect(statements).toHaveLength(7)
    expect(statements[5]).toBe(
      `INSERT INTO "user" ("id","name") VALUES('u2','two\nlines;');`,
    )
  })

  test('refuses a dump cut short', () => {
    expect(() => splitStatements(`INSERT INTO t VALUES('a;`)).toThrow(
      /ends inside a statement/,
    )
  })
})

describe('orderDump', () => {
  test('restores a dump whose rows come before the table they refer to', () => {
    const run = (sql: string) => {
      const db = new DatabaseSync(':memory:')
      db.exec('PRAGMA foreign_keys=ON')
      db.exec(`BEGIN;\n${sql}\nCOMMIT;`)
      return db
    }
    expect(() => run(dump)).toThrow(/no such table: main.user/)
    const db = run(orderDump(dump))
    expect(db.prepare('SELECT name FROM user ORDER BY id').all()).toEqual([
      { name: "O'Brien; 'x'" },
      { name: 'two\nlines;' },
    ])
    expect(db.prepare('SELECT count(*) AS n FROM session').get()).toEqual({
      n: 1,
    })
  })
})
