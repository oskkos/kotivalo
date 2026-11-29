// Writes the developer reference's pages (#147) into
// docs/developer/src/content/docs/reference/, which is gitignored: the site
// is built from them by `pnpm docs:build`. The pages are built by pure
// functions in scripts/docs/; this file only reads the inputs and writes.
//
// Usage: pnpm docs:generate
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSchema, schemaPage } from './docs/schema.ts'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'docs/developer/src/content/docs/reference')

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8')

const pages: Record<string, () => string> = {
  schema: () => schemaPage(parseSchema(read('src/server/db/schema.ts'))),
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
for (const [name, build] of Object.entries(pages)) {
  writeFileSync(join(OUT, `${name}.md`), build())
  console.log(`✓ reference/${name}.md`)
}
