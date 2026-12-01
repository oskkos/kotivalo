import { sql } from 'drizzle-orm'
import { user } from './schema'

/**
 * A user's name as another person may see it: `null` for a deleted account,
 * whose name is erased. Plain `CASE` with no database-specific functions.
 * Select the user table through a join; show the result with `personName()`
 * from `#/lib/person-name`.
 */
export const personName = () =>
  sql<string | null>`case when ${user.deletedAt} is null then ${user.name} end`
