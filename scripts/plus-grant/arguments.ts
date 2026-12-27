// The arguments of `pnpm plus:grant` (openspec: plus, "Granting Plus with a
// command").

export const USAGE =
  'Usage: pnpm plus:grant <email> [days], with 1 to 365 days (30 by default)'

const DEFAULT_DAYS = 30
const MAX_DAYS = 365

/**
 * The addresses the command takes. Narrower than what email allows, and
 * without quotes: the address goes into the statement's text, because
 * `wrangler d1 execute` takes no parameters.
 */
const EMAIL = /^[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+$/u

export interface GrantArguments {
  /** Lowercased, as accounts store it. */
  email: string
  days: number
}

/** The arguments, or undefined when something is missing or malformed. */
export function parseArguments(
  args: readonly string[],
): GrantArguments | undefined {
  const [address = '', days = String(DEFAULT_DAYS), ...rest] = args
  const count = /^\d+$/.test(days) ? Number(days) : 0
  if (
    rest.length > 0 ||
    !EMAIL.test(address) ||
    count < 1 ||
    count > MAX_DAYS
  ) {
    return undefined
  }
  return { email: address.toLowerCase(), days: count }
}
