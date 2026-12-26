// `pnpm tax-guidance` and `pnpm tax-guidance:check`: the guidance's text
// (src/features/tax-help/guidance/text.json) written from, or compared with,
// the Tax Administration's pages. Everything outside the pages and the file
// comes in as a parameter, so the tests need no network.
import { GUIDANCE_DOCUMENTS } from '../../src/features/tax-help/guidance/catalogue.ts'
import {
  buildGuidance,
  guidanceChanges,
  type GuidanceText,
  type Page,
} from './guidance.ts'

export interface TaxGuidanceDeps {
  fetchPage: (url: string) => Promise<Page>
  readSaved: () => GuidanceText | undefined
  writeSaved: (guidance: GuidanceText) => void
  /** ISO date. */
  today: string
  log: (line: string) => void
}

export async function runTaxGuidance(
  check: boolean,
  deps: TaxGuidanceDeps,
): Promise<number> {
  const pages = Object.fromEntries(
    await Promise.all(
      GUIDANCE_DOCUMENTS.map(
        async ({ id, url }) => [id, await deps.fetchPage(url)] as const,
      ),
    ),
  ) as Record<(typeof GUIDANCE_DOCUMENTS)[number]['id'], Page>
  const saved = deps.readSaved()
  const { guidance, problems } = buildGuidance(
    pages,
    saved?.readOn ?? deps.today,
  )
  if (problems.length > 0) {
    for (const problem of problems) {
      deps.log(problem)
    }
    return 1
  }
  const changes =
    saved === undefined
      ? ['there is no saved guidance yet']
      : guidanceChanges(saved, guidance)
  if (check) {
    if (changes.length === 0) {
      deps.log(`The guidance read on ${saved?.readOn ?? '?'} is up to date.`)
      return 0
    }
    deps.log('The Tax Administration has changed the guidance:')
    for (const change of changes) {
      deps.log(`- ${change}`)
    }
    deps.log('Run `pnpm tax-guidance`, read the diff and rerun the evaluation.')
    return 1
  }
  if (changes.length === 0) {
    deps.log(`No change: the guidance read on ${saved?.readOn ?? '?'} stands.`)
    return 0
  }
  deps.writeSaved({ ...guidance, readOn: deps.today })
  deps.log(`Wrote ${String(Object.keys(guidance.sections).length)} sections:`)
  for (const change of changes) {
    deps.log(`- ${change}`)
  }
  return 0
}
