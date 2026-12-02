import { ESLint } from 'eslint'
import { describe, expect, test } from 'vitest'

// Lints a snippet as if it were a file, with the repository's own config,
// and gives the layer rule's messages.
async function layerMessages(filePath: string, code: string) {
  const eslint = new ESLint({ cwd: process.cwd() })
  const results = await eslint.lintText(code, { filePath })
  return results
    .flatMap((result) => result.messages)
    .filter((message) => message.ruleId === 'kotivalo/layers')
    .map((message) => message.message)
}

describe('Imports follow the layers', () => {
  test('lib/ may not import the server', async () => {
    const messages = await layerMessages(
      'src/lib/format.ts',
      "import { CHARGE_KINDS } from '#/server/db/schema'\nexport const kinds = CHARGE_KINDS\n",
    )
    expect(messages).toEqual([
      'Library may not import Server core (src/server/db/schema.ts). See LAYERS in scripts/docs/layers.ts (the Architecture page).',
    ])
  }, 60_000)

  test('a relative import, a re-export and import() are checked too', async () => {
    const messages = await layerMessages(
      'src/lib/format.ts',
      [
        "import { x } from '../server/files/upload'",
        "export { y } from '../server/files/quota'",
        "export const z = () => import('#/server/email/layout')",
        'export const w = x',
      ].join('\n'),
    )
    expect(messages).toHaveLength(3)
  }, 60_000)

  test('the UI may import types, not values, from a repository', async () => {
    const file = 'src/features/transactions/TransactionsPage.tsx'
    const types = await layerMessages(
      file,
      "import type { Transaction } from './transaction.repository.server'\nexport type T = Transaction\n",
    )
    const values = await layerMessages(
      file,
      "import { transactionRepository } from './transaction.repository.server'\nexport const r = transactionRepository\n",
    )
    expect(types).toEqual([])
    expect(values).toEqual([
      'Feature UI may import only types from Repositories (src/features/transactions/transaction.repository.server.ts): use `import type`. See LAYERS in scripts/docs/layers.ts (the Architecture page).',
    ])
  }, 60_000)

  test('only the UI may use the theme; the server code may use the tokens', async () => {
    const theme =
      "import { roles } from '#/theme/roles'\nexport const r = roles\n"
    const tokens =
      "import { radii } from '#/theme/tokens'\nexport const r = radii\n"
    expect(await layerMessages('src/components/Page.tsx', theme)).toEqual([])
    expect(await layerMessages('src/server/email/layout.ts', tokens)).toEqual(
      [],
    )
    expect(await layerMessages('src/server/email/layout.ts', theme)).toEqual([
      'Server core may not import Theme (src/theme/roles.ts). See LAYERS in scripts/docs/layers.ts (the Architecture page).',
    ])
  }, 60_000)

  test('tests and packages are not checked', async () => {
    expect(
      await layerMessages(
        'src/lib/format.test.ts',
        "import { CHARGE_KINDS } from '#/server/db/schema'\nexport const k = CHARGE_KINDS\n",
      ),
    ).toEqual([])
    expect(
      await layerMessages(
        'src/lib/format.ts',
        "import { z } from 'zod'\nexport const s = z.string()\n",
      ),
    ).toEqual([])
  }, 60_000)
})
