// The log events page (#147): every event the app logs, found in the code as
// a call `<logger>.info|warn|error|debug('<capability>.<what_happened>', …)`,
// on the server (the request context's `log`) and in the browser
// (`clientLog`, src/lib/client-log.ts).
import ts from 'typescript'
import { code, page, slug, sourceLink, table } from './markdown.ts'
import {
  calleeName,
  isAppSource,
  lineOf,
  nodes,
  syntaxTree,
  type SourceFile,
} from './source.ts'

export type Level = 'debug' | 'info' | 'warn' | 'error'

export interface LogCall {
  event: string
  level: Level
  source: 'server' | 'client'
  /** The fields passed, by name; a spread is `...name`. */
  fields: string[]
  /** Whether an error object is passed as the third argument. */
  withError: boolean
  /** Logged through `recordChange`, which also records it in the change history. */
  recorded?: true
  file: string
  line: number
}

const LEVELS = new Set<string>(['debug', 'info', 'warn', 'error'])
// CLAUDE.md, "Logging": `<capability>.<what_happened>` in snake_case.
const EVENT = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/

function fieldNames(argument: ts.Expression | undefined): string[] {
  if (!argument || !ts.isObjectLiteralExpression(argument)) {
    return []
  }
  return argument.properties.map((p) => {
    if (ts.isSpreadAssignment(p)) {
      return `...${p.expression.getText()}`
    }
    return p.name.getText()
  })
}

/**
 * The event names an expression can be: a string literal, or a condition of
 * two (`corrects ? 'tenancy.rent_corrected' : 'tenancy.rent_changed'`), each
 * logged by its own branch.
 */
function eventNames(expression: ts.Expression | undefined): string[] {
  if (!expression) {
    return []
  }
  if (ts.isStringLiteral(expression)) {
    return EVENT.test(expression.text) ? [expression.text] : []
  }
  if (ts.isConditionalExpression(expression)) {
    return [
      ...eventNames(expression.whenTrue),
      ...eventNames(expression.whenFalse),
    ]
  }
  return []
}

/**
 * The log calls in some files, in file and line order. Besides
 * `<logger>.<level>('<event>', fields)`, a call `recordChange(deps,
 * '<event>', fields)` (features/change-history/record.server.ts) logs the
 * event at `info`, without its `subjectId`, which is recorded, not logged.
 */
export function findLogCalls(files: SourceFile[]): LogCall[] {
  const calls: LogCall[] = []
  for (const file of files.filter((f) => isAppSource(f.path))) {
    const tree = syntaxTree(file)
    for (const node of nodes(tree)) {
      if (!ts.isCallExpression(node)) {
        continue
      }
      const callee = calleeName(node)
      const change =
        ts.isIdentifier(node.expression) && callee === 'recordChange'
      const logger = ts.isPropertyAccessExpression(node.expression)
      if (!change && !(logger && LEVELS.has(callee))) {
        continue
      }
      const events = eventNames(node.arguments.at(change ? 1 : 0))
      const fields = fieldNames(node.arguments.at(change ? 2 : 1))
      const receiver = ts.isPropertyAccessExpression(node.expression)
        ? node.expression.expression.getText(tree)
        : ''
      for (const event of events) {
        calls.push({
          event,
          level: change ? 'info' : (callee as Level),
          source: receiver === 'clientLog' ? 'client' : 'server',
          fields: change ? fields.filter((f) => f !== 'subjectId') : fields,
          withError: !change && node.arguments.length > 2,
          ...(change ? { recorded: true as const } : {}),
          file: file.path,
          line: lineOf(node, tree),
        })
      }
    }
  }
  return calls.sort((a, b) =>
    a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1,
  )
}

export interface LogEvent {
  event: string
  levels: Level[]
  sources: ('server' | 'client')[]
  fields: string[]
  withError: boolean
  calls: { file: string; line: number }[]
}

const LEVEL_ORDER: Level[] = ['error', 'warn', 'info', 'debug']

/** The calls grouped by event name, in name order. */
export function logEvents(calls: LogCall[]): LogEvent[] {
  const byEvent = new Map<string, LogCall[]>()
  for (const c of calls) {
    byEvent.set(c.event, [...(byEvent.get(c.event) ?? []), c])
  }
  return [...byEvent.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([event, group]) => ({
      event,
      levels: LEVEL_ORDER.filter((l) => group.some((c) => c.level === l)),
      sources: (['server', 'client'] as const).filter((s) =>
        group.some((c) => c.source === s),
      ),
      fields: [...new Set(group.flatMap((c) => c.fields))],
      withError: group.some((c) => c.withError),
      calls: group.map(({ file, line }) => ({ file, line })),
    }))
}

function row(e: LogEvent): string[] {
  return [
    code(e.event),
    e.levels.map((l) => (l === 'error' ? '**error**' : l)).join(', '),
    e.sources.join(', '),
    [...e.fields.map(code), e.withError ? 'an error object' : '']
      .filter(Boolean)
      .join(', '),
    e.calls.map((c) => sourceLink(c.file, c.line)).join('<br>'),
  ]
}

export function logEventsPage(events: LogEvent[]): string {
  const capabilities = [...new Set(events.map((e) => e.event.split('.')[0]))]
  const errors = events.filter((e) => e.levels.includes('error'))
  const body = [
    `${String(events.length)} events, named \`<capability>.<what_happened>\`. Server lines are JSON written through the request context's \`log\` and carry \`traceId\`, \`versionId\`, \`commit\` and, once the session is known, \`userId\`; browser lines are sent by \`clientLog\` to \`POST /api/log\` and written with \`source: "client"\` and their fields prefixed \`client_\`. No line carries personal data: ids, never names, email addresses or amounts (CLAUDE.md, "Logging").`,
    '',
    '## Errors',
    '',
    ':::caution',
    'Every `error` line becomes a Cloudflare Workers Issue and so an alert. A connection failure in the browser is sent as `warn` with `network: true` instead.',
    ':::',
    '',
    ...errors.map(
      (e) =>
        `- [${code(e.event)}](#${slug(e.event.split('.')[0])}) (${e.sources.join(', ')})`,
    ),
    ...capabilities.flatMap((capability) => [
      '',
      `## ${capability}`,
      '',
      table(
        ['Event', 'Level', 'Source', 'Fields', 'Logged in'],
        events.filter((e) => e.event.startsWith(`${capability}.`)).map(row),
      ),
    ]),
  ].join('\n')
  return page(
    {
      title: 'Log events',
      description:
        'Every event the server and the browser log, with its level, fields and where it is logged.',
      order: 3,
    },
    body,
  )
}
