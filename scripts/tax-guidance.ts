// pnpm tax-guidance: reads the Tax Administration's guidance into
// src/features/tax-help/guidance/text.json; `--check` only compares (the weekly
// workflow, .github/workflows/tax-guidance.yml). README, "Tax help".
import { readFileSync, writeFileSync } from 'node:fs'
import { setTimeout } from 'node:timers/promises'
import type { GuidanceText } from '../src/features/tax-help/guidance/catalogue.ts'
import type { Page } from './tax-help/guidance.ts'
import { runTaxGuidance } from './tax-help/run.ts'

const FILE = new URL(
  '../src/features/tax-help/guidance/text.json',
  import.meta.url,
)

async function fetchOnce(url: string): Promise<Page> {
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Kotivalo guidance check' },
      signal: AbortSignal.timeout(30_000),
    })
    return response.ok
      ? { html: await response.text() }
      : { error: `${String(response.status)} from ${url}` }
  } catch (error) {
    return { error: `${String(error)} (${url})` }
  }
}

process.exitCode = await runTaxGuidance(process.argv.includes('--check'), {
  // vero.fi has answered 404 once for a page that was there a moment later, so
  // a page counts as unreadable only after three tries.
  fetchPage: async (url) => {
    let page = await fetchOnce(url)
    for (let retry = 0; retry < 2 && 'error' in page; retry++) {
      await setTimeout(5_000)
      page = await fetchOnce(url)
    }
    return page
  },
  readSaved: () => {
    try {
      return JSON.parse(readFileSync(FILE, 'utf8')) as GuidanceText
    } catch {
      return undefined
    }
  },
  writeSaved: (guidance) => {
    writeFileSync(FILE, `${JSON.stringify(guidance, null, 2)}\n`)
  },
  today: new Date().toISOString().slice(0, 10),
  log: (line) => {
    console.log(line)
  },
})
