// Writes the developer reference's pages (#147) into
// docs/developer/src/content/docs/reference/, which is gitignored: the site
// is built from them by `pnpm docs:build`. The pages are built by pure
// functions in scripts/docs/; this file only reads the inputs and writes.
//
// Usage: pnpm docs:generate
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, relative } from 'node:path'
import { findLogCalls, logEvents, logEventsPage } from './docs/logs.ts'
import { findRoutes, findServerFunctions, routesPage } from './docs/routes.ts'
import { parseSchema, schemaPage } from './docs/schema.ts'
import type { SourceFile } from './docs/source.ts'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'docs/developer/src/content/docs/reference')

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8')

/** The app's TypeScript files under src/, as paths from the root. */
function appSources(): SourceFile[] {
  return readdirSync(join(ROOT, 'src'), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
    .map((d) => relative(ROOT, join(d.parentPath, d.name)))
    .sort()
    .map((path) => ({ path, text: read(path) }))
}

const sources = appSources()

const pages: Record<string, () => string> = {
  schema: () => schemaPage(parseSchema(read('src/server/db/schema.ts'))),
  'log-events': () => logEventsPage(logEvents(findLogCalls(sources))),
  routes: () => routesPage(findRoutes(sources), findServerFunctions(sources)),
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
for (const [name, build] of Object.entries(pages)) {
  writeFileSync(join(OUT, `${name}.md`), build())
  console.log(`✓ reference/${name}.md`)
}
