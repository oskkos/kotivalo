// Where the guide's Plus mark links: the Kotivalo Plus page in the page's
// language (openspec: user-guide, "Plus features are marked in the guide").
// Finnish is the root; Swedish and English live under their codes.
const PREFIX: Record<string, string> = { fi: '', sv: '/sv', en: '/en' }

export function plusPagePath(language: string): string {
  return `${PREFIX[language] ?? ''}/kotivalo-plus/`
}
