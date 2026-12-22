// pnpm funnel: how far new accounts get, read from production (openspec:
// funnel). One aggregate read query through Wrangler: only counts leave the
// database. Needs a Cloudflare sign-in (`wrangler login`) or
// CLOUDFLARE_API_TOKEN; README, "Reading the funnel".
import { execFileSync } from 'node:child_process'
import { runFunnel } from './funnel/run.ts'

process.exitCode = runFunnel(
  (args) =>
    execFileSync('pnpm', ['exec', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  (text) => {
    console.log(text)
  },
  (text) => {
    console.error(text)
  },
)
