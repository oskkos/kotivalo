// Statements in a migration that can break the version that is still running:
// migrations are applied before the new code is live (CLAUDE.md, "Migrations
// run before the new code is live").
//
// `__new_` is drizzle-kit's rebuild of a SQLite table (create a copy, drop the
// old one, rename). On D1 the drop can also empty the tables that refer to it
// with ON DELETE CASCADE.

const BREAKING = /\bDROP\b|\bRENAME\b|__new_/i

/** Accepts a breaking statement, with the reason why it is safe. */
const ACCEPTED = /--\s*breaking-ok:[ \t]*\S/

/** The breaking statements of a migration that carry no `breaking-ok`. */
export function breakingStatements(sql: string): string[] {
  return sql
    .split('--> statement-breakpoint')
    .filter((chunk) => !ACCEPTED.test(chunk))
    .map((chunk) =>
      // Strings first, so that a "--" inside one doesn't start a comment.
      chunk
        .replace(/'(?:[^']|'')*'|--.*$/gm, (part) =>
          part.startsWith("'") ? "''" : '',
        )
        .trim(),
    )
    .filter((statement) => BREAKING.test(statement))
}
