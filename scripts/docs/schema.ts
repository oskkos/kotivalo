// The database schema page (#147): the tables of src/server/db/schema.ts,
// read from its syntax tree, so the column helpers (cents(), validity(), …)
// show as they are written rather than as the SQL types they become.
import ts from 'typescript'
import { cell, code, page, slug, sourceLink, table } from './markdown.ts'

export interface Column {
  /** The TypeScript property, e.g. `propertyId`. */
  property: string
  /** The SQL column, e.g. `property_id`. */
  name: string
  /** The builder or helper it is made with, e.g. `text`, `cents`, `validity`. */
  helper: string
  sqlType: 'TEXT' | 'INTEGER'
  notNull: boolean
  primaryKey: boolean
  unique: boolean
  /** The allowed values of an `enum` column. */
  values?: string[]
  /** A `.default(…)` as written, or `generated` for `$defaultFn`. */
  default?: string
  references?: { table: string; column: string; onDelete?: string }
  /** The JSDoc comment on the property. */
  doc?: string
}

export interface Constraint {
  kind: 'index' | 'unique' | 'primary key'
  name?: string
  columns: string[]
}

export interface Table {
  name: string
  /** The exported constant, e.g. `propertyAccess`. */
  variable: string
  line: number
  doc?: string
  columns: Column[]
  constraints: Constraint[]
  /** Has `valid_from` / `valid_to` from validity(): a validity-period table. */
  validity: boolean
}

const TEXT_BUILDERS = new Set(['text', 'id', 'isoDate'])

function jsDoc(node: ts.Node, source: ts.SourceFile): string | undefined {
  const ranges = ts.getLeadingCommentRanges(source.text, node.pos) ?? []
  const last = ranges.at(-1)
  if (last === undefined) {
    return undefined
  }
  const text = source.text.slice(last.pos, last.end)
  if (!text.startsWith('/**')) {
    return undefined
  }
  return text
    .replace(/^\/\*\*|\*\/$/g, '')
    .split('\n')
    .map((l) => l.replace(/^\s*\* ?/, '').trim())
    .join(' ')
    .trim()
}

/** `const NAMES = ['a', 'b'] as const` in the file, by name. */
function stringArrays(source: ts.SourceFile): Map<string, string[]> {
  const arrays = new Map<string, string[]>()
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) {
      continue
    }
    for (const d of statement.declarationList.declarations) {
      let init = d.initializer
      if (init && ts.isAsExpression(init)) {
        init = init.expression
      }
      if (
        ts.isIdentifier(d.name) &&
        init &&
        ts.isArrayLiteralExpression(init) &&
        init.elements.every(ts.isStringLiteral)
      ) {
        arrays.set(
          d.name.text,
          init.elements.map((e) => (e as ts.StringLiteral).text),
        )
      }
    }
  }
  return arrays
}

/** The calls of a builder chain, from the base call outwards. */
function chain(expression: ts.Expression): ts.CallExpression[] {
  const calls: ts.CallExpression[] = []
  let node: ts.Expression = expression
  while (ts.isCallExpression(node)) {
    calls.unshift(node)
    node = ts.isPropertyAccessExpression(node.expression)
      ? node.expression.expression
      : node.expression
  }
  return calls
}

function calleeName(call: ts.CallExpression): string {
  const callee = call.expression
  if (ts.isIdentifier(callee)) {
    return callee.text
  }
  return ts.isPropertyAccessExpression(callee) ? callee.name.text : ''
}

/** `() => properties.id` as the variable and property. */
function referenced(
  call: ts.CallExpression,
): { variable: string; property: string; onDelete?: string } | undefined {
  const target = call.arguments.at(0)
  const options = call.arguments.at(1)
  if (
    !target ||
    !ts.isArrowFunction(target) ||
    !ts.isPropertyAccessExpression(target.body) ||
    !ts.isIdentifier(target.body.expression)
  ) {
    return undefined
  }
  let onDelete: string | undefined
  if (options && ts.isObjectLiteralExpression(options)) {
    for (const p of options.properties) {
      if (
        ts.isPropertyAssignment(p) &&
        p.name.getText() === 'onDelete' &&
        ts.isStringLiteral(p.initializer)
      ) {
        onDelete = p.initializer.text
      }
    }
  }
  return {
    variable: target.body.expression.text,
    property: target.body.name.text,
    onDelete,
  }
}

interface RawReference {
  variable: string
  property: string
  onDelete?: string
}

function column(
  property: string,
  expression: ts.Expression,
  source: ts.SourceFile,
  arrays: Map<string, string[]>,
  doc: string | undefined,
): (Column & { rawReference?: RawReference }) | undefined {
  const calls = chain(expression)
  const base = calls.at(0)
  if (base === undefined) {
    return undefined
  }
  const helper = calleeName(base)
  const nameArg = base.arguments.at(0)
  const options = base.arguments.at(1)
  const name =
    helper === 'id'
      ? 'id'
      : nameArg && ts.isStringLiteral(nameArg)
        ? nameArg.text
        : property
  const result: Column & { rawReference?: RawReference } = {
    property,
    name,
    helper,
    sqlType: TEXT_BUILDERS.has(helper) ? 'TEXT' : 'INTEGER',
    notNull: false,
    primaryKey: helper === 'id',
    unique: false,
    doc,
  }
  if (helper === 'id') {
    result.notNull = true
    result.default = 'generated'
  }
  if (options && ts.isObjectLiteralExpression(options)) {
    for (const p of options.properties) {
      if (!ts.isPropertyAssignment(p)) {
        continue
      }
      const key = p.name.getText(source)
      if (key === 'enum' && ts.isIdentifier(p.initializer)) {
        result.values = arrays.get(p.initializer.text)
      }
      if (
        key === 'mode' &&
        ts.isStringLiteral(p.initializer) &&
        p.initializer.text === 'boolean'
      ) {
        result.helper = 'integer (boolean)'
      }
    }
  }
  for (const call of calls.slice(1)) {
    switch (calleeName(call)) {
      case 'notNull':
        result.notNull = true
        break
      case 'primaryKey':
        result.primaryKey = true
        result.notNull = true
        break
      case 'unique':
        result.unique = true
        break
      case 'default':
        result.default = call.arguments.at(0)?.getText(source)
        break
      case '$defaultFn':
        result.default = 'generated'
        break
      case 'references':
        result.rawReference = referenced(call)
        break
    }
  }
  return result
}

/** The columns `t.a, t.b` of an index or a primary key, as properties. */
function onColumns(args: readonly ts.Expression[]): string[] {
  return args.filter(ts.isPropertyAccessExpression).map((a) => a.name.text)
}

function constraints(
  extras: ts.Expression | undefined,
  source: ts.SourceFile,
): (Constraint & { properties: string[] })[] {
  if (
    !extras ||
    !ts.isArrowFunction(extras) ||
    !ts.isArrayLiteralExpression(extras.body)
  ) {
    return []
  }
  const found: (Constraint & { properties: string[] })[] = []
  for (const element of extras.body.elements) {
    const calls = chain(element)
    const base = calls.at(0)
    if (base === undefined) {
      continue
    }
    const builder = calleeName(base)
    const nameArg = base.arguments.at(0)
    const name =
      nameArg && ts.isStringLiteral(nameArg) ? nameArg.text : undefined
    if (builder === 'primaryKey') {
      const options = base.arguments.at(0)
      const columns =
        options && ts.isObjectLiteralExpression(options)
          ? options.properties.find(
              (p): p is ts.PropertyAssignment =>
                ts.isPropertyAssignment(p) &&
                p.name.getText(source) === 'columns',
            )?.initializer
          : undefined
      found.push({
        kind: 'primary key',
        columns: [],
        properties:
          columns && ts.isArrayLiteralExpression(columns)
            ? onColumns(columns.elements)
            : [],
      })
      continue
    }
    const on = calls.find((c) => calleeName(c) === 'on')
    found.push({
      kind: builder === 'index' ? 'index' : 'unique',
      name,
      columns: [],
      properties: on ? onColumns(on.arguments) : [],
    })
  }
  return found
}

/** Every `sqliteTable(…)` in the schema module, in the file's order. */
export function parseSchema(sourceText: string): Table[] {
  const source = ts.createSourceFile(
    'schema.ts',
    sourceText,
    ts.ScriptTarget.Latest,
    true,
  )
  const arrays = stringArrays(source)
  const tables: (Table & { raw: Map<string, RawReference> })[] = []
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) {
      continue
    }
    for (const d of statement.declarationList.declarations) {
      const init = d.initializer
      if (
        !ts.isIdentifier(d.name) ||
        !init ||
        !ts.isCallExpression(init) ||
        calleeName(init) !== 'sqliteTable'
      ) {
        continue
      }
      const nameArg = init.arguments.at(0)
      const columnsArg = init.arguments.at(1)
      const extras = init.arguments.at(2)
      if (
        !nameArg ||
        !ts.isStringLiteral(nameArg) ||
        !columnsArg ||
        !ts.isObjectLiteralExpression(columnsArg)
      ) {
        continue
      }
      const columns: Column[] = []
      const raw = new Map<string, RawReference>()
      let validity = false
      for (const p of columnsArg.properties) {
        if (ts.isSpreadAssignment(p)) {
          const calls = chain(p.expression)
          const first = calls.at(0)
          if (first && calleeName(first) === 'validity') {
            validity = true
            const helper = 'validity'
            columns.push(
              {
                property: 'validFrom',
                name: 'valid_from',
                helper,
                sqlType: 'TEXT',
                notNull: true,
                primaryKey: false,
                unique: false,
                doc: 'The first day of the period.',
              },
              {
                property: 'validTo',
                name: 'valid_to',
                helper,
                sqlType: 'TEXT',
                notNull: false,
                primaryKey: false,
                unique: false,
                doc: 'The last day of the period; null while it is open-ended.',
              },
            )
          }
          continue
        }
        if (!ts.isPropertyAssignment(p)) {
          continue
        }
        const property = p.name.getText(source)
        const c = column(
          property,
          p.initializer,
          source,
          arrays,
          jsDoc(p, source),
        )
        if (c) {
          const { rawReference, ...plain } = c
          if (rawReference) {
            raw.set(property, rawReference)
          }
          columns.push(plain)
        }
      }
      const byProperty = new Map(columns.map((c) => [c.property, c.name]))
      tables.push({
        name: nameArg.text,
        variable: d.name.text,
        line:
          source.getLineAndCharacterOfPosition(statement.getStart(source))
            .line + 1,
        doc: jsDoc(statement, source),
        columns,
        constraints: constraints(extras, source).map(
          ({ properties, ...c }) => ({
            ...c,
            columns: properties.map((p) => byProperty.get(p) ?? p),
          }),
        ),
        validity,
        raw,
      })
    }
  }
  // References name a variable and property; resolve them to SQL names.
  const byVariable = new Map(tables.map((t) => [t.variable, t]))
  return tables.map(({ raw, ...t }) => ({
    ...t,
    columns: t.columns.map((plain) => {
      // A composite primary key is declared beside the columns.
      const inKey = t.constraints.some(
        (k) => k.kind === 'primary key' && k.columns.includes(plain.name),
      )
      const c = inKey ? { ...plain, primaryKey: true, notNull: true } : plain
      const r = raw.get(c.property)
      if (!r) {
        return c
      }
      const target = byVariable.get(r.variable)
      return {
        ...c,
        references: {
          table: target?.name ?? r.variable,
          column:
            target?.columns.find((tc) => tc.property === r.property)?.name ??
            r.property,
          onDelete: r.onDelete,
        },
      }
    }),
  }))
}

/**
 * The tables a delete of `root` removes through `ON DELETE CASCADE`, as a
 * tree: each table with the tables its own delete cascades to.
 */
export interface CascadeNode {
  table: string
  via: string
  children: CascadeNode[]
}

export function cascades(tables: Table[], root: string): CascadeNode[] {
  const walk = (parent: string, seen: Set<string>): CascadeNode[] =>
    tables.flatMap((t) =>
      t.columns
        .filter(
          (c) =>
            c.references?.table === parent &&
            c.references.onDelete === 'cascade' &&
            !seen.has(t.name),
        )
        .map((c) => ({
          table: t.name,
          via: c.name,
          children: walk(t.name, new Set([...seen, t.name])),
        })),
    )
  return walk(root, new Set([root]))
}

/**
 * An ER diagram of some tables: their key columns only (the tables below have
 * them all), and the references between them. References to tables outside
 * the set are left out.
 */
export function mermaid(tables: Table[]): string {
  const names = new Set(tables.map((t) => t.name))
  // Left to right: a flat's tables are many children of a few parents, so
  // the diagram grows down rather than across the content column.
  const lines = ['erDiagram', '  direction LR']
  for (const t of tables) {
    lines.push(`  ${t.name} {`)
    for (const c of t.columns) {
      const keys = [
        c.primaryKey ? 'PK' : '',
        c.references && names.has(c.references.table) ? 'FK' : '',
        c.unique ? 'UK' : '',
      ].filter(Boolean)
      if (keys.length > 0) {
        lines.push(
          `    ${c.helper.replace(/\W.*$/, '')} ${c.name} ${keys.join(', ')}`,
        )
      }
    }
    lines.push('  }')
  }
  for (const t of tables) {
    for (const c of t.columns) {
      if (!c.references || !names.has(c.references.table)) {
        continue
      }
      // Parent: exactly one, or zero or one when the reference is nullable.
      const parent = c.notNull ? '||' : '|o'
      const child = c.unique ? 'o|' : 'o{'
      lines.push(
        `  ${c.references.table} ${parent}--${child} ${t.name} : "${c.name}"`,
      )
    }
  }
  return ['```mermaid', ...lines, '```'].join('\n')
}

/** A flat's tables: `properties` and every table its delete cascades to. */
function flatTables(tables: Table[]): Table[] {
  const names = new Set<string>(['properties'])
  const add = (nodes: CascadeNode[]) => {
    for (const n of nodes) {
      names.add(n.table)
      add(n.children)
    }
  }
  add(cascades(tables, 'properties'))
  return tables.filter((t) => names.has(t.name))
}

function cascadeList(nodes: CascadeNode[], depth = 0): string[] {
  return nodes.flatMap((n) => [
    `${'  '.repeat(depth)}- [${code(n.table)}](#${slug(n.table)}) (${code(n.via)})`,
    ...cascadeList(n.children, depth + 1),
  ])
}

const HELPER_NOTES: Record<string, string> = {
  id: 'UUID text, generated in the app',
  cents: 'money in integer cents',
  tenths: 'one decimal as integer tenths',
  basisPoints: 'a share in basis points, 5000 = 50 %',
  instant: 'a point in time as epoch milliseconds',
  isoDate: 'a calendar date, `YYYY-MM-DD`',
  validity: 'a validity period, ISO dates',
}

function columnRow(c: Column): string[] {
  const type = HELPER_NOTES[c.helper]
    ? `${code(c.helper === 'validity' ? 'validity()' : `${c.helper}()`)} ${c.sqlType}`
    : code(c.helper)
  const keys = [
    c.primaryKey ? 'PK' : '',
    c.unique ? 'unique' : '',
    c.notNull && !c.primaryKey ? 'not null' : '',
  ]
    .filter(Boolean)
    .join(', ')
  const references = c.references
    ? `[${code(c.references.table)}](#${slug(c.references.table)}).${code(c.references.column)}${c.references.onDelete ? ` on delete ${c.references.onDelete}` : ''}`
    : ''
  const notes = [
    c.values ? `One of ${c.values.map(code).join(', ')}.` : '',
    c.default ? `Default ${code(c.default)}.` : '',
    c.doc ? cell(c.doc) : '',
  ]
    .filter(Boolean)
    .join(' ')
  return [code(c.name), type, keys, references, notes]
}

export function schemaPage(tables: Table[]): string {
  const roots = ['properties', 'user'].filter((r) =>
    tables.some((t) => t.name === r),
  )
  const body = [
    `${String(tables.length)} tables in ${sourceLink('src/server/db/schema.ts')}, with the migrations in \`migrations/\`. Money is integer cents, dates are ISO text and shares are basis points; the column helpers are in ${sourceLink('src/server/db/columns.ts')}:`,
    '',
    table(
      ['Helper', 'Stores'],
      Object.entries(HELPER_NOTES).map(([h, note]) => [code(`${h}()`), note]),
    ),
    '',
    '## Diagrams',
    '',
    'Key columns only; every column is in [Tables](#tables).',
    '',
    "### A flat's tables",
    '',
    'The references to `user` (who owns, created or uploaded a row) are left out of this diagram.',
    '',
    mermaid(flatTables(tables)),
    '',
    '### Users and signing in',
    '',
    mermaid(
      tables.filter((t) => !flatTables(tables).some((f) => f.name === t.name)),
    ),
    '',
    '## Validity-period tables',
    '',
    'Rows are periods (`valid_from` / `valid_to`) that are never overwritten: a change closes the open period and starts the next.',
    '',
    ...tables
      .filter((t) => t.validity)
      .map((t) => `- [${code(t.name)}](#${slug(t.name)})`),
    '',
    '## Cascades',
    '',
    'Deleting a row deletes the rows that reference it with `ON DELETE CASCADE`, and theirs in turn. Deleting a flat relies on this alone.',
    ...roots.flatMap((r) => [
      '',
      `### Deleting a ${code(r)} row`,
      '',
      ...cascadeList(cascades(tables, r)),
    ]),
    '',
    '### References without a cascade',
    '',
    "A row that one of these references can't be deleted while the reference exists:",
    '',
    ...tables.flatMap((t) =>
      t.columns
        .filter((c) => c.references && c.references.onDelete !== 'cascade')
        .map(
          (c) =>
            `- [${code(t.name)}](#${slug(t.name)}).${code(c.name)} → ${code(c.references?.table ?? '')}${c.references?.onDelete ? ` (on delete ${c.references.onDelete})` : ''}`,
        ),
    ),
    '',
    '## Tables',
    ...tables.flatMap((t) => [
      '',
      `### ${t.name}`,
      '',
      [
        t.validity ? '**Validity periods.**' : '',
        t.doc ? cell(t.doc) : '',
        `Defined in ${sourceLink('src/server/db/schema.ts', t.line)} as ${code(t.variable)}.`,
      ]
        .filter(Boolean)
        .join(' '),
      '',
      table(
        ['Column', 'Type', 'Keys', 'References', 'Notes'],
        t.columns.map(columnRow),
      ),
      ...(t.constraints.length > 0
        ? [
            '',
            ...t.constraints.map(
              (c) =>
                `- ${c.kind}${c.name ? ` ${code(c.name)}` : ''} on ${c.columns.map(code).join(', ')}`,
            ),
          ]
        : []),
    ]),
  ].join('\n')
  return page(
    {
      title: 'Database schema',
      description:
        'Every D1 table with its columns, column helpers, references and cascades.',
      order: 1,
    },
    body,
  )
}
