// pnpm backup:order-dump <dump.sql> <ordered.sql>: a D1 dump in an order that
// restores (scripts/backup/order-dump.ts). README, "Backups and restore".
import { readFileSync, writeFileSync } from 'node:fs'
import { orderDump } from './backup/order-dump.ts'

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  console.error('usage: pnpm backup:order-dump <dump.sql> <ordered.sql>')
  process.exit(1)
}
writeFileSync(output, orderDump(readFileSync(input, 'utf8')))
