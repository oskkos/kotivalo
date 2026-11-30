import { ESLint } from 'eslint'
import { describe, expect, test } from 'vitest'

// Lints a snippet as if it were a file, with the repository's own config.
async function messagesFor(filePath: string, code: string) {
  const eslint = new ESLint({ cwd: process.cwd() })
  const results = await eslint.lintText(code, { filePath })
  return results.flatMap((result) => result.messages)
}

describe('Colours come from the colour scheme', () => {
  test('A component importing the tokens is refused', async () => {
    const messages = await messagesFor(
      'src/features/account/AccountPage.tsx',
      "import { colors } from '#/theme/tokens'\nexport const card = colors.plum\n",
    )
    const refused = messages.find(
      (message) =>
        message.ruleId === '@typescript-eslint/no-restricted-imports',
    )
    expect(refused?.message).toContain('palette role')
  }, 60_000)

  test('A relative import of the tokens is refused too', async () => {
    const messages = await messagesFor(
      'src/features/account/AccountPage.tsx',
      "import { colors } from '../../theme/tokens'\nexport const card = colors.plum\n",
    )
    const refused = messages.find(
      (message) =>
        message.ruleId === '@typescript-eslint/no-restricted-imports',
    )
    expect(refused?.message).toContain('palette role')
  }, 60_000)

  test('The theme and the email layout may read the tokens', async () => {
    for (const filePath of [
      'src/theme/theme.ts',
      'src/server/email/layout.ts',
    ]) {
      const messages = await messagesFor(
        filePath,
        "import { colors } from '#/theme/tokens'\nexport const card = colors.plum\n",
      )
      expect(
        messages.filter(
          (message) =>
            message.ruleId === '@typescript-eslint/no-restricted-imports',
        ),
      ).toEqual([])
    }
  }, 60_000)

  test('Sizes from the tokens are still allowed in components', async () => {
    const messages = await messagesFor(
      'src/features/account/AccountPage.tsx',
      "import { radii } from '#/theme/tokens'\nexport const r = radii.card\n",
    )
    expect(
      messages.filter(
        (message) =>
          message.ruleId === '@typescript-eslint/no-restricted-imports',
      ),
    ).toEqual([])
  }, 60_000)
})
