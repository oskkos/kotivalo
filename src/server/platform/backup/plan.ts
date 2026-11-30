// What the backup Worker does on a run, decided from bucket listings alone
// (pure, so it is tested without buckets). README, "Backups and restore".
//
// The backup bucket holds:
//   d1/<YYYY-MM-DD>.sql   the database dump of that day (UTC)
//   files/<key>           a copy of each file in the app's bucket
//   deleted/<key>         a marker, written when <key> left the app's bucket;
//                         its upload time is when the deletion was noticed
//
// Everything is kept BACKUP_RETENTION_DAYS: a dump from its upload, a deleted
// file from its marker. Deletions people ask for reach the backups within
// that time (#77).

export const BACKUP_RETENTION_DAYS = 30

export const DUMP_PREFIX = 'd1/'
export const FILE_PREFIX = 'files/'
export const MARKER_PREFIX = 'deleted/'

const DAY_MS = 24 * 60 * 60 * 1000

export interface ListedObject {
  key: string
  uploaded: Date
}

/** The day's dump, e.g. "d1/2026-11-30.sql" (UTC). */
export function dumpKey(now: Date): string {
  return `${DUMP_PREFIX}${now.toISOString().slice(0, 10)}.sql`
}

function expired(uploaded: Date, now: Date): boolean {
  return now.getTime() - uploaded.getTime() >= BACKUP_RETENTION_DAYS * DAY_MS
}

/** Dumps older than the retention time. */
export function expiredDumps(dumps: readonly ListedObject[], now: Date) {
  return dumps.filter((dump) => expired(dump.uploaded, now)).map((d) => d.key)
}

export interface FilePlan {
  /** App keys to copy into files/<key>. */
  copy: string[]
  /** App keys gone from the app's bucket: write deleted/<key>. */
  mark: string[]
  /** Markers of keys back in the app's bucket: delete deleted/<key>. */
  unmark: string[]
  /** App keys deleted long enough ago: delete files/<key> and its marker. */
  purge: string[]
  /** Work left for later runs because of the budget. */
  pending: number
}

/**
 * The run's work on files, at most `budget` storage operations: a copy costs
 * two (read and write), a marker one, a purge or unmark one per key. The
 * oldest work goes first by key order, so later runs pick up the rest.
 */
export function planFiles(input: {
  /** Keys in the app's bucket. */
  source: readonly string[]
  /** Keys under files/, without the prefix. */
  copied: readonly string[]
  /** Objects under deleted/, keys without the prefix. */
  markers: readonly ListedObject[]
  now: Date
  budget: number
}): FilePlan {
  const source = new Set(input.source)
  const copied = new Set(input.copied)
  const marked = new Map(input.markers.map((m) => [m.key, m.uploaded]))

  const toPurge: string[] = []
  const toUnmark: string[] = []
  for (const [key, uploaded] of marked) {
    if (source.has(key)) {
      toUnmark.push(key)
    } else if (expired(uploaded, input.now)) {
      toPurge.push(key)
    }
  }
  const toMark = [...copied].filter((k) => !source.has(k) && !marked.has(k))
  const toCopy = [...source].filter((key) => !copied.has(key))

  let left = input.budget
  const take = (keys: string[], cost: number) => {
    const count = Math.max(0, Math.min(keys.length, Math.floor(left / cost)))
    left -= count * cost
    return keys.sort().slice(0, count)
  }
  // Cheap bookkeeping first, so a large copy backlog can't hold up deletions.
  const purge = take(toPurge, 1)
  const unmark = take(toUnmark, 1)
  const mark = take(toMark, 1)
  const copy = take(toCopy, 2)
  const total = toPurge.length + toUnmark.length + toMark.length + toCopy.length
  return {
    copy,
    mark,
    unmark,
    purge,
    pending: total - copy.length - mark.length - unmark.length - purge.length,
  }
}
