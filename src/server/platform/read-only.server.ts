// The demo's database and bucket (openspec: public-demo): they can only be
// read, whatever function, route or middleware asks, so nothing a visitor
// does can change what the next one sees.

export class ReadOnlyError extends Error {
  override name = 'ReadOnlyError'

  constructor() {
    super('The demo saves nothing')
  }
}

/** Quoted strings and names, and comments: their words are not keywords. */
const QUOTED =
  /'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\]|--[^\n]*|\/\*[\s\S]*?\*\//g

/**
 * True for one statement that only reads: a `SELECT`, or a `WITH` with no
 * writing keyword. Anything unsure is not a read. Values are parameters, so
 * what a user typed is never in the text.
 */
export function isRead(sql: string): boolean {
  const bare = sql.replace(QUOTED, ' ').trim().replace(/;\s*$/, '')
  if (bare.includes(';')) {
    return false
  }
  if (/^select\b/i.test(bare)) {
    return true
  }
  return (
    /^with\b/i.test(bare) && !/\b(insert|update|delete|replace)\b/i.test(bare)
  )
}

/**
 * D1 that only reads: `prepare()` refuses anything but a read, `batch()`
 * takes only what `prepare()` made, and the rest is refused.
 */
export function readOnlyD1(d1: D1Database): D1Database {
  const reads = new WeakSet<D1PreparedStatement>()
  const allow = (statement: D1PreparedStatement): D1PreparedStatement => {
    const bind = statement.bind.bind(statement)
    statement.bind = (...values: unknown[]) => allow(bind(...values))
    reads.add(statement)
    return statement
  }
  const refuse = () => {
    throw new ReadOnlyError()
  }
  const readOnly = {
    prepare(sql: string) {
      if (!isRead(sql)) {
        refuse()
      }
      return allow(d1.prepare(sql))
    },
    async batch<T>(statements: D1PreparedStatement[]) {
      if (!statements.every((statement) => reads.has(statement))) {
        refuse()
      }
      return d1.batch<T>(statements)
    },
    exec: refuse,
    dump: refuse,
    withSession: refuse,
  }
  // D1Database is an abstract class in the types, an interface in practice:
  // Drizzle calls only prepare() and batch().
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  return readOnly
}

/** A bucket that only reads. */
export function readOnlyBucket(bucket: R2Bucket): R2Bucket {
  const refuse = () => Promise.reject(new ReadOnlyError())
  const readOnly = {
    get: bucket.get.bind(bucket),
    head: bucket.head.bind(bucket),
    list: bucket.list.bind(bucket),
    put: refuse,
    delete: refuse,
    createMultipartUpload: refuse,
    resumeMultipartUpload: () => {
      throw new ReadOnlyError()
    },
  }
  return readOnly
}
