import { join } from 'node:path'

const GUIDE = join(import.meta.dirname, '..')

/** The screenshots, by language; gitignored. */
export const SHOTS_DIR = join(GUIDE, 'src/assets/shots')
/** The demo accounts' signed-in browser states, by language; gitignored. */
export const AUTH_DIR = join(GUIDE, '.auth')
/** The month each demo address's data was filled in, `YYYY-MM`, by address. */
export const FILLED = join(AUTH_DIR, 'filled.json')

/** The repository root. */
export const ROOT_DIR = join(GUIDE, '../..')

/** A language's demo accounts: their saved states and their address. */
export function authFiles(language: string): {
  dir: string
  annika: string
  oskari: string
  /** The address the saved states belong to (GUIDE_DEMO_TAG may change it). */
  accounts: string
} {
  const dir = join(AUTH_DIR, language)
  return {
    dir,
    annika: join(dir, 'annika.json'),
    oskari: join(dir, 'oskari.json'),
    accounts: join(dir, 'accounts.txt'),
  }
}
