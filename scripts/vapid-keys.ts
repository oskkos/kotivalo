// Prints a new VAPID key pair for push reminders (README, "Push reminders").
// The public key goes in `VAPID_PUBLIC_KEY` in wrangler.jsonc, the private
// key in the production secret:
//   wrangler secret put VAPID_PRIVATE_KEY --env production
// Rotating the pair turns every device's push reminders off, so do it only
// if the private key leaks.
//
// Usage: pnpm push:keys
import { newVapidKeys } from './push/keys.ts'

const keys = await newVapidKeys()
process.stdout.write(
  `VAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}\n`,
)
