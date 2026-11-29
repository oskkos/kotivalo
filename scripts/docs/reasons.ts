// The reason codes page (#147): the codes of src/lib/reasons.ts with their
// messages in every language. A FieldReason is shown under its field; an
// AlertReason as an alert with a title (`reason_<code>_title`).
import ts from 'typescript'
import { cell, code, page, sourceLink, table } from './markdown.ts'
import { lineOf, syntaxTree, type SourceFile } from './source.ts'

export const LANGUAGES = ['fi', 'sv', 'en'] as const
export type Language = (typeof LANGUAGES)[number]
export type Messages = Record<Language, Record<string, unknown>>

export interface ReasonCode {
  code: string
  kind: 'field' | 'alert'
  line: number
}

const KINDS: Record<string, ReasonCode['kind']> = {
  FieldReason: 'field',
  AlertReason: 'alert',
}

/** The string literals of `type FieldReason` and `type AlertReason`. */
export function parseReasons(file: SourceFile): ReasonCode[] {
  const tree = syntaxTree(file)
  const codes: ReasonCode[] = []
  for (const statement of tree.statements) {
    if (!ts.isTypeAliasDeclaration(statement)) {
      continue
    }
    const kind = KINDS[statement.name.text] as ReasonCode['kind'] | undefined
    if (kind === undefined) {
      continue
    }
    const members = ts.isUnionTypeNode(statement.type)
      ? statement.type.types
      : [statement.type]
    for (const member of members) {
      if (ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal)) {
        codes.push({
          code: member.literal.text,
          kind,
          line: lineOf(member, tree),
        })
      }
    }
  }
  return codes
}

function message(messages: Messages, language: Language, key: string) {
  const text = messages[language][key]
  return typeof text === 'string'
    ? cell(text).replace(/</g, '&lt;')
    : '*missing*'
}

function reasonTable(
  codes: ReasonCode[],
  messages: Messages,
  withTitle: boolean,
): string {
  return table(
    ['Code', ...LANGUAGES],
    codes.map((c) => [
      code(c.code),
      ...LANGUAGES.map((l) =>
        withTitle
          ? `**${message(messages, l, `reason_${c.code}_title`)}**<br>${message(messages, l, `reason_${c.code}`)}`
          : message(messages, l, `reason_${c.code}`),
      ),
    ]),
  )
}

export function reasonsPage(codes: ReasonCode[], messages: Messages): string {
  const fields = codes.filter((c) => c.kind === 'field')
  const alerts = codes.filter((c) => c.kind === 'alert')
  const sorted = (list: ReasonCode[]) =>
    [...list].sort((a, b) => (a.code < b.code ? -1 : 1))
  const body = [
    `Schemas and server functions return a code, never text; \`reasonText(reason)\` in ${sourceLink('src/lib/reasons.ts')} turns it into the user's language through the messages \`reason_<code>\` (and \`reason_<code>_title\` for an alert) in \`messages/*.json\`. ${String(fields.length)} field codes and ${String(alerts.length)} alert codes.`,
    '',
    '## Field reasons',
    '',
    'Shown under the field they belong to (`FieldReason`).',
    '',
    reasonTable(sorted(fields), messages, false),
    '',
    '## Alert reasons',
    '',
    'Shown as an alert with a title (`AlertReason`).',
    '',
    reasonTable(sorted(alerts), messages, true),
  ].join('\n')
  return page(
    {
      title: 'Reason codes',
      description:
        'The reason codes of validation errors and expected failures, with their messages in Finnish, Swedish and English.',
      order: 5,
    },
    body,
  )
}
