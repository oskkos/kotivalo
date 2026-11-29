import { join } from 'node:path'

const GUIDE = join(import.meta.dirname, '..')

/** The screenshots, by language; gitignored. */
export const SHOTS_DIR = join(GUIDE, 'src/assets/shots')
/** The demo accounts' signed-in browser states; gitignored. */
export const AUTH_DIR = join(GUIDE, '.auth')
export const ANNIKA = join(AUTH_DIR, 'annika.json')
export const JUSSI = join(AUTH_DIR, 'jussi.json')
/** The address the saved states belong to (GUIDE_DEMO_TAG may change it). */
export const ACCOUNTS = join(AUTH_DIR, 'accounts.txt')
/** The month each demo address's data was filled in, `YYYY-MM`, by address. */
export const FILLED = join(AUTH_DIR, 'filled.json')

/** The repository root. */
export const ROOT_DIR = join(GUIDE, '../..')
