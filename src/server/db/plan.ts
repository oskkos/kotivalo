// Kotivalo Plus and the free tier's flat limit as SQL conditions (openspec:
// plus). The rule that decides whether a user may record on a flat, in the
// statement that writes, so no write can skip it and two parallel writes
// can't both pass a check made before them. Like periods.ts it may use
// Drizzle: it is plain SQL (EXISTS, COUNT, AND/OR) that works in SQLite and
// PostgreSQL alike.
//
// The rule (design.md, decision 3), for the actor A and the flat F:
// - covered: some user with Plus has an owner row for F
// - counted flats of A: owner rows, not archived by A, not covered
// - kept: the counted rows whose `kept_active_at` is set
// - A may record on F when A owns F and any of these holds:
//   - A has Plus
//   - F is covered
//   - F is counted, and either there are no more counted flats than the
//     limit, or F is kept and between one and the limit flats are kept
// - a member of F with recording rights (`recording_granted_at`) may record
//   on F when some owner of F may ("ownerMayRecord" for that owner): the
//   owners' plan decides, never the member's own Plus
//
// `features/plus/standing.ts` is the same rule in TypeScript for the pages;
// both run the cases of `features/plus/standing.cases.ts`.
import {
  and,
  count,
  eq,
  exists,
  isNotNull,
  isNull,
  sql,
  type SQL,
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { FREE_FLAT_LIMIT } from '#/lib/free-tier'
import type { Db } from '#/server/platform/db.server'
import { plusSubscriptions, propertyAccess } from './schema'

/** The user has Kotivalo Plus. */
export function hasPlus(db: Db, userId: unknown) {
  return exists(
    db
      .select({ one: sql`1` })
      .from(plusSubscriptions)
      .where(sql`${plusSubscriptions.userId} = ${userId}`),
  )
}

/** Some user's Plus covers the flat: a Plus holder owns it. */
export function covered(db: Db, propertyId: unknown) {
  const owners = alias(propertyAccess, 'cover_access')
  return exists(
    db
      .select({ one: sql`1` })
      .from(owners)
      .where(
        and(
          sql`${owners.propertyId} = ${propertyId}`,
          eq(owners.role, 'owner'),
          hasPlus(db, sql`${owners.userId}`),
        ),
      ),
  )
}

/** The user's flats that count toward the limit, as a subquery. */
function countedFlats(db: Db, userId: unknown, keptOnly = false, scope = '') {
  const rows = alias(propertyAccess, `${scope}counted_access`)
  return db
    .select({ n: count() })
    .from(rows)
    .where(
      and(
        sql`${rows.userId} = ${userId}`,
        eq(rows.role, 'owner'),
        isNull(rows.archivedAt),
        keptOnly ? isNotNull(rows.keptActiveAt) : undefined,
        sql`not ${covered(db, sql`${rows.propertyId}`)}`,
      ),
    )
}

/** The actor owns the flat and may record on it: the owner rule. */
function ownerMayRecord(db: Db, actorId: unknown, propertyId: unknown) {
  const mine = alias(propertyAccess, 'my_access')
  const all = countedFlats(db, actorId)
  const kept = countedFlats(db, actorId, true)
  return exists(
    db
      .select({ one: sql`1` })
      .from(mine)
      .where(
        and(
          sql`${mine.propertyId} = ${propertyId}`,
          sql`${mine.userId} = ${actorId}`,
          eq(mine.role, 'owner'),
          sql`(${hasPlus(db, actorId)}
            or ${covered(db, propertyId)}
            or (${mine.archivedAt} is null
              and ((${all}) <= ${FREE_FLAT_LIMIT}
                or (${mine.keptActiveAt} is not null
                  and (${kept}) between 1 and ${FREE_FLAT_LIMIT}))))`,
        ),
      ),
  )
}

/**
 * Some owner of the flat may record on it: the owners' plan, which decides
 * for a member with recording rights. It is the owner rule for each owner
 * with the parts that hold for every owner taken out: an owner with Plus
 * means the flat is covered, so Plus is read once as `covered`, not per owner.
 * (SQLite refuses an expression nested more than 100 deep, and the nested
 * subqueries of a write's guard add up, so this stays shallow.)
 */
export function someOwnerMayRecord(db: Db, propertyId: unknown) {
  const owners = alias(propertyAccess, 'member_owner_access')
  const all = countedFlats(db, sql`${owners.userId}`)
  const kept = countedFlats(db, sql`${owners.userId}`, true)
  return sql`(${covered(db, propertyId)}
    or ${exists(
      db
        .select({ one: sql`1` })
        .from(owners)
        .where(
          and(
            sql`${owners.propertyId} = ${propertyId}`,
            eq(owners.role, 'owner'),
            isNull(owners.archivedAt),
            sql`((${all}) <= ${FREE_FLAT_LIMIT}
              or (${owners.keptActiveAt} is not null
                and (${kept}) between 1 and ${FREE_FLAT_LIMIT}))`,
          ),
        ),
    )})`
}

/**
 * The actor may record on the flat: the condition that goes into every write
 * of a flat's tenancies and money, in place of an owner check. An owner by
 * the owner rule, a member with recording rights when some owner may.
 */
export function mayRecord(db: Db, actorId: unknown, propertyId: unknown) {
  const member = alias(propertyAccess, 'recording_member_access')
  return sql`(${ownerMayRecord(db, actorId, propertyId)}
    or ${exists(
      db
        .select({ one: sql`1` })
        .from(member)
        .where(
          and(
            sql`${member.propertyId} = ${propertyId}`,
            sql`${member.userId} = ${actorId}`,
            eq(member.role, 'member'),
            isNotNull(member.recordingGrantedAt),
            someOwnerMayRecord(db, propertyId),
          ),
        ),
    )})`
}

declare const recordingGuardBrand: unique symbol

/**
 * A write's condition that starts with `mayRecord`: only `recordingGuard()`
 * makes one, so a statement that asks for it can't be given a condition
 * without the plan rule.
 */
export type RecordingGuard = SQL & { readonly [recordingGuardBrand]: true }

/**
 * `mayRecord` for the actor and the flat, and the write's own conditions
 * (the row is the flat's), as one condition.
 */
export function recordingGuard(
  db: Db,
  actorId: unknown,
  propertyId: unknown,
  ...conditions: (SQL | undefined)[]
): RecordingGuard {
  // `and()` gives undefined only for no conditions; mayRecord is always one.
  return and(
    mayRecord(db, actorId, propertyId),
    ...conditions,
  ) as RecordingGuard
}

/**
 * The user may take one more flat that counts toward the limit: adding a
 * flat, or restoring an archived one (`propertyId`, which counts again unless
 * Plus covers it).
 */
export function withinFreeLimit(db: Db, userId: unknown, propertyId?: unknown) {
  return sql`(${hasPlus(db, userId)}
    or ${propertyId === undefined ? sql`0` : covered(db, propertyId)}
    or (${countedFlats(db, userId)}) < ${FREE_FLAT_LIMIT})`
}

/**
 * The user has to choose their active flat: no Plus, more counted flats than
 * the limit, and none or more than the limit of them kept active.
 */
export function mustChoose(db: Db, userId: unknown) {
  const all = countedFlats(db, userId)
  const kept = countedFlats(db, userId, true)
  return sql`(not ${hasPlus(db, userId)}
    and (${all}) > ${FREE_FLAT_LIMIT}
    and ((${kept}) = 0 or (${kept}) > ${FREE_FLAT_LIMIT}))`
}

/** The flat counts toward the user's limit. */
export function countsToward(db: Db, userId: unknown, propertyId: unknown) {
  const row = alias(propertyAccess, 'counts_access')
  return exists(
    db
      .select({ one: sql`1` })
      .from(row)
      .where(
        and(
          sql`${row.propertyId} = ${propertyId}`,
          sql`${row.userId} = ${userId}`,
          eq(row.role, 'owner'),
          isNull(row.archivedAt),
          sql`not ${covered(db, propertyId)}`,
        ),
      ),
  )
}
