// pnpm plus:grant <email> [days]: gives an account Kotivalo Plus in
// production for a limited time, 30 days by default (openspec: plus). Needs a
// Cloudflare sign-in (`wrangler login`) or CLOUDFLARE_API_TOKEN that may write
// to D1; README, "Granting Plus by hand".
import { runPlusGrant } from './plus-grant/run.ts'
import { runWithPnpm } from './wrangler.ts'

process.exitCode = runPlusGrant(
  process.argv.slice(2),
  new Date(),
  runWithPnpm,
  (text) => {
    console.log(text)
  },
  (text) => {
    console.error(text)
  },
)
