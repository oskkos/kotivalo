// Every OpenSpec proposal says what is new, and an archived change's entry is
// in the app's list as approved (openspec: whats-new; CLAUDE.md, "Commits
// within a change"). Reads files only.
//
// Usage: pnpm news:check
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { ENTRIES } from '../src/features/whats-new/entries.ts'
import { checkNews, type Proposal } from './news/check.ts'
import { activeChanges, CHANGES, ROOT } from './traceability/files.ts'

const ARCHIVE = join(CHANGES, 'archive')

function proposals(): Proposal[] {
  const active = activeChanges().map((change) => ({
    change,
    dir: join(CHANGES, change),
    archivedOn: undefined,
  }))
  const archived = (existsSync(ARCHIVE) ? readdirSync(ARCHIVE) : []).map(
    (change) => ({
      change,
      dir: join(ARCHIVE, change),
      // `openspec archive` puts the day in front of the change's name.
      archivedOn: change.slice(0, 10),
    }),
  )
  return [...active, ...archived].flatMap(({ change, dir, archivedOn }) => {
    const file = join(dir, 'proposal.md')
    return existsSync(file)
      ? [{ change, archivedOn, markdown: readFileSync(file, 'utf8') }]
      : []
  })
}

const read = proposals()
const { problems, pending } = checkNews({
  proposals: read,
  entries: ENTRIES,
  messages: JSON.parse(
    readFileSync(join(ROOT, 'messages/fi.json'), 'utf8'),
  ) as Record<string, unknown>,
  today: new Date().toISOString().slice(0, 10),
})

console.log(`What's new: ${String(read.length)} proposals.`)
if (pending.length > 0) {
  console.log('\nPending in active changes, not blocking until archived:')
  for (const line of pending) {
    console.log(`  · ${line}`)
  }
}
if (problems.length > 0) {
  console.error('\nProblems:')
  for (const line of problems) {
    console.error(`  ✗ ${line}`)
  }
  process.exitCode = 1
}
