// Puts a D1 dump (`wrangler d1 export`, or the backup Worker's d1/<day>.sql)
// in an order it can be restored in. D1 writes the tables in the order the
// database keeps them, and a table that a migration rebuilt (user) comes
// after the tables that refer to it, so its rows can't be inserted first:
// "no such table: main.user". Here the PRAGMA lines come first, then every
// CREATE TABLE, then the rest (rows, indexes) in their own order.

/** The dump's statements. D1 ends each one with ";" at the end of a line. */
export function splitStatements(sql: string): string[] {
  const statements: string[] = []
  let current: string[] = []
  let quotes = 0
  for (const line of sql.split('\n')) {
    current.push(line)
    // A ";" inside a string doesn't end the statement: strings escape ' as
    // '', so an even count means every string is closed.
    quotes += line.split("'").length - 1
    if (line.endsWith(';') && quotes % 2 === 0) {
      statements.push(current.join('\n'))
      current = []
      quotes = 0
    }
  }
  const rest = current.join('\n').trim()
  if (rest) {
    throw new Error(`the dump ends inside a statement: ${rest.slice(0, 80)}`)
  }
  return statements
}

export function orderDump(sql: string): string {
  const statements = splitStatements(sql)
  const pragma = (s: string) => /^PRAGMA /i.test(s)
  const table = (s: string) => /^CREATE TABLE /i.test(s)
  return (
    [
      ...statements.filter(pragma),
      ...statements.filter(table),
      ...statements.filter((s) => !pragma(s) && !table(s)),
    ].join('\n') + '\n'
  )
}
