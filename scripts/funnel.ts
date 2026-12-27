// pnpm funnel: how far new accounts get, read from production (openspec:
// funnel). One aggregate read query through Wrangler: only counts leave the
// database. Needs a Cloudflare sign-in (`wrangler login`) or
// CLOUDFLARE_API_TOKEN; README, "Reading the funnel".
import { runFunnel } from './funnel/run.ts'
import { runWithPnpm } from './wrangler.ts'

process.exitCode = runFunnel(
  runWithPnpm,
  (text) => {
    console.log(text)
  },
  (text) => {
    console.error(text)
  },
)
