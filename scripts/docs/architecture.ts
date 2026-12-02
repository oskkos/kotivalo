// The architecture page (#170): the layers of src/ and the directions in
// which a file may import another, as a model written here, and the imports
// as they are, read from the code: between the layers, the ones that break
// the model, and between the features, with their cycles.
import ts from 'typescript'
import { cell, code, page, sourceLink, table } from './markdown.ts'
import {
  isAppSource,
  lineOf,
  nodes,
  syntaxTree,
  type SourceFile,
} from './source.ts'

export interface Layer {
  id: string
  name: string
  /** The files, as the page shows them. */
  files: string
  /** The files, as a pattern on the path from the repository root. */
  match: RegExp
  description: string
  /** The layers this one may import, besides itself. */
  mayUse: string[]
  /** The layers it may import types from only (`import type`). */
  mayUseTypes?: string[]
  /**
   * Used from everywhere: the diagram of the imports leaves out the arrows
   * to it, except those against the model, and the table counts them.
   */
  base?: true
}

/**
 * The layers from the outside in. A file belongs to the first layer whose
 * pattern matches. The model, not the code: a change of direction is a
 * decision made here, and the page shows where the code differs from it.
 */
export const LAYERS: Layer[] = [
  {
    id: 'entry',
    name: 'Entry points',
    files: 'src/server.ts, src/start.ts, src/router.tsx',
    match: /^src\/(server|start|router)\.tsx?$/,
    description:
      'The Worker entry, the server function middleware and the router: they wire the app together.',
    mayUse: [
      'routes',
      'platform',
      'server',
      'components',
      'lib',
      'theme',
      'tokens',
      'messages',
    ],
  },
  {
    id: 'routes',
    name: 'Routes',
    files: 'src/routes/, src/routeTree.gen.ts',
    match: /^src\/(routes\/|routeTree\.gen\.ts$)/,
    description:
      'File routes, kept thin: a page renders a feature component, a server route (/api/*) checks access and serves.',
    mayUse: [
      'ui',
      'functions',
      'feature-server',
      'repositories',
      'domain',
      'components',
      'platform',
      'server',
      'lib',
      'theme',
      'tokens',
      'messages',
    ],
  },
  {
    id: 'ui',
    name: 'Feature UI',
    files: 'src/features/*/*.tsx',
    match: /^src\/features\/[^/]+\/.*\.tsx$/,
    description:
      "A capability's pages and components. They reach the server only through server functions, and take the types of what those return from the server code.",
    mayUse: [
      'functions',
      'domain',
      'components',
      'server',
      'lib',
      'theme',
      'tokens',
      'messages',
    ],
    mayUseTypes: ['feature-server', 'repositories'],
  },
  {
    id: 'functions',
    name: 'Server functions',
    files: 'src/features/*/functions.ts',
    match: /^src\/features\/[^/]+\/functions\.ts$/,
    description:
      'The createServerFn endpoints the UI calls: they check the session and the input, then call the server code.',
    mayUse: [
      'feature-server',
      'repositories',
      'domain',
      'platform',
      'server',
      'lib',
      'messages',
    ],
  },
  {
    id: 'feature-server',
    name: 'Feature server code',
    files: 'src/features/*/*.server.ts',
    match:
      /^src\/features\/[^/]+\/(?!.*\.repository\.server\.ts$).*\.server\.ts$/,
    description:
      'Server-only work of a capability that spans repositories: loading a page, deleting with files, sending an email.',
    mayUse: ['repositories', 'domain', 'platform', 'server', 'lib', 'messages'],
  },
  {
    id: 'repositories',
    name: 'Repositories',
    files: 'src/features/*/*.repository.server.ts',
    match: /^src\/features\/[^/]+\/.*\.repository\.server\.ts$/,
    description:
      'All database access, with Drizzle: one factory per aggregate, taking db.',
    mayUse: ['domain', 'platform', 'server', 'lib', 'messages'],
  },
  {
    id: 'domain',
    name: 'Feature domain',
    files: 'src/features/*/*.ts (the rest)',
    match: /^src\/features\//,
    description:
      'Pure code of a capability: schemas, calculations, statuses, email and PDF builders. No database, no request.',
    mayUse: ['server', 'lib', 'tokens', 'messages'],
  },
  {
    id: 'components',
    name: 'Shared components',
    files: 'src/components/',
    match: /^src\/components\//,
    description:
      'UI shared by the features: form fields, the page frame, navigation.',
    mayUse: ['lib', 'theme', 'tokens', 'messages'],
  },
  {
    id: 'platform',
    name: 'Platform',
    files: 'src/server/platform/',
    match: /^src\/server\/platform\//,
    description:
      'The Cloudflare adapters and the per-request context: the only code that touches bindings, Better Auth or D1 and R2 APIs.',
    mayUse: ['server', 'lib', 'messages'],
  },
  {
    id: 'server',
    name: 'Server core',
    files: 'src/server/{auth,db,email,files,log,pwa}/',
    match: /^src\/server\//,
    description:
      'Portable server interfaces and helpers: the schema, period writes, the Auth, FileStorage and Logger interfaces, the email layout. The platform implements them, so they import from it only the type of the database (Db).',
    mayUse: ['lib', 'tokens', 'messages'],
    mayUseTypes: ['platform'],
  },
  {
    id: 'lib',
    base: true,
    name: 'Library',
    files: 'src/lib/',
    match: /^src\/lib\//,
    description:
      'Pure helpers for both sides: formatting, dates, reasons, decimals.',
    mayUse: ['messages'],
  },
  {
    id: 'tokens',
    name: 'Design tokens',
    files: 'src/theme/tokens.ts, src/theme/theme-color.ts',
    match: /^src\/theme\/(tokens|theme-color)\.ts$/,
    description:
      'The brand colours, radii, shadows and fonts as plain values: the theme is built from them, and the emails, the offline page and the PDF, which have their own CSS, read them too.',
    mayUse: ['lib'],
  },
  {
    id: 'theme',
    name: 'Theme',
    files: 'src/theme/ (the rest)',
    match: /^src\/theme\//,
    description:
      'The MUI theme, the colour roles and the colour scheme choice: for the UI only.',
    mayUse: ['tokens', 'lib', 'messages'],
  },
  {
    id: 'messages',
    base: true,
    name: 'Messages',
    files: 'src/paraglide/ (generated)',
    match: /^src\/paraglide\//,
    description:
      'The Paraglide message functions compiled from messages/*.json.',
    mayUse: [],
  },
]

export function layerOf(
  path: string,
  layers: Layer[] = LAYERS,
): Layer | undefined {
  return layers.find((l) => l.match.test(path))
}

/** The feature a file belongs to: `src/features/<name>/…` → `<name>`. */
export function featureOf(path: string): string | undefined {
  return /^src\/features\/([^/]+)\//.exec(path)?.[1]
}

export interface Import {
  specifier: string
  line: number
  /** `import type`, or every name imported with `type`. */
  typeOnly: boolean
}

function isTypeOnly(
  declaration: ts.ImportDeclaration | ts.ExportDeclaration,
): boolean {
  if (ts.isExportDeclaration(declaration)) {
    return declaration.isTypeOnly
  }
  const clause = declaration.importClause
  if (!clause) {
    return false
  }
  if (clause.phaseModifier === ts.SyntaxKind.TypeKeyword) {
    return true
  }
  const bindings = clause.namedBindings
  return (
    clause.name === undefined &&
    bindings !== undefined &&
    ts.isNamedImports(bindings) &&
    bindings.elements.length > 0 &&
    bindings.elements.every((e) => e.isTypeOnly)
  )
}

/** The imports, re-exports and `import()` calls of a file. */
export function findImports(file: SourceFile): Import[] {
  const tree = syntaxTree(file)
  const found: Import[] = []
  for (const node of nodes(tree)) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      found.push({
        specifier: node.moduleSpecifier.text,
        line: lineOf(node, tree),
        typeOnly: isTypeOnly(node),
      })
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      found.push({
        specifier: node.arguments[0].text,
        line: lineOf(node, tree),
        typeOnly: false,
      })
    }
  }
  return found
}

function normalise(path: string): string {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (part === '..') {
      parts.pop()
    } else if (part !== '.' && part !== '') {
      parts.push(part)
    }
  }
  return parts.join('/')
}

const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx']

/**
 * The file an import points to, as a path from the root, or undefined for a
 * package. `#/x` is `src/x`; a `.js` ending is dropped, as TypeScript does.
 * A path inside src/paraglide/ is kept even though the files are generated.
 */
export function resolveImport(
  from: string,
  specifier: string,
  exists: (path: string) => boolean,
): string | undefined {
  let base: string
  if (specifier.startsWith('#/')) {
    base = `src/${specifier.slice(2)}`
  } else if (specifier.startsWith('.')) {
    base = `${from.slice(0, from.lastIndexOf('/'))}/${specifier}`
  } else {
    return undefined
  }
  const path = normalise(base).replace(/\.js$/, '')
  if (path.startsWith('src/paraglide/')) {
    return path
  }
  for (const ending of EXTENSIONS) {
    if (exists(path + ending)) {
      return path + ending
    }
  }
  return undefined
}

export interface Dependency {
  from: string
  to: string
  line: number
  typeOnly: boolean
}

/** Every import from an app file to another file in src/. */
export function findDependencies(files: SourceFile[]): Dependency[] {
  const paths = new Set(files.map((f) => f.path))
  const exists = (path: string) => paths.has(path)
  return files
    .filter((f) => isAppSource(f.path))
    .flatMap((file) =>
      findImports(file).flatMap((i) => {
        const to = resolveImport(file.path, i.specifier, exists)
        return to === undefined || to === file.path
          ? []
          : [{ from: file.path, to, line: i.line, typeOnly: i.typeOnly }]
      }),
    )
}

export interface Edge {
  from: string
  to: string
  count: number
}

function countEdges(pairs: [string, string][]): Edge[] {
  const counts = new Map<string, Edge>()
  for (const [from, to] of pairs) {
    const key = `${from}\u0000${to}`
    const edge = counts.get(key) ?? { from, to, count: 0 }
    edge.count += 1
    counts.set(key, edge)
  }
  return [...counts.values()].sort(
    (a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to),
  )
}

/** Whether the model allows an import: within a layer, or to one it may use. */
export function isAllowed(d: Dependency, layers: Layer[] = LAYERS): boolean {
  const from = layerOf(d.from, layers)
  const to = layerOf(d.to, layers)
  if (from === undefined || to === undefined || from.id === to.id) {
    return true
  }
  return (
    from.mayUse.includes(to.id) ||
    (d.typeOnly && (from.mayUseTypes ?? []).includes(to.id))
  )
}

export interface LayerEdge extends Edge {
  /** How many of the imports go against the model. */
  broken: number
}

/** Imports between different layers, counted, with those against the model. */
export function layerEdges(
  deps: Dependency[],
  layers: Layer[] = LAYERS,
): LayerEdge[] {
  const between = deps.filter((d) => {
    const from = layerOf(d.from, layers)
    const to = layerOf(d.to, layers)
    return from && to && from.id !== to.id
  })
  const id = (path: string) => layerOf(path, layers)?.id ?? ''
  const broken = countEdges(
    between
      .filter((d) => !isAllowed(d, layers))
      .map((d): [string, string] => [id(d.from), id(d.to)]),
  )
  return countEdges(
    between.map((d): [string, string] => [id(d.from), id(d.to)]),
  ).map((e) => ({
    ...e,
    broken: broken.find((b) => b.from === e.from && b.to === e.to)?.count ?? 0,
  }))
}

/** Imports to a layer that the importing file's layer may not use. */
export function violations(
  deps: Dependency[],
  layers: Layer[] = LAYERS,
): Dependency[] {
  return deps.filter((d) => !isAllowed(d, layers))
}

/** Imports from one feature folder to another, counted. */
export function featureEdges(deps: Dependency[]): Edge[] {
  return countEdges(
    deps.flatMap((d): [string, string][] => {
      const from = featureOf(d.from)
      const to = featureOf(d.to)
      return from && to && from !== to ? [[from, to]] : []
    }),
  )
}

/**
 * The groups of features that import each other in a cycle (strongly
 * connected components of two or more), each sorted, largest first.
 */
export function cycles(edges: Edge[]): string[][] {
  const next = new Map<string, string[]>()
  for (const e of edges) {
    next.set(e.from, [...(next.get(e.from) ?? []), e.to])
  }
  const names = [...new Set(edges.flatMap((e) => [e.from, e.to]))].sort()
  // Tarjan's algorithm.
  const index = new Map<string, number>()
  const low = new Map<string, number>()
  const stack: string[] = []
  const onStack = new Set<string>()
  const groups: string[][] = []
  const visit = (v: string) => {
    index.set(v, index.size)
    low.set(v, index.get(v) ?? 0)
    stack.push(v)
    onStack.add(v)
    for (const w of next.get(v) ?? []) {
      if (!index.has(w)) {
        visit(w)
        low.set(v, Math.min(low.get(v) ?? 0, low.get(w) ?? 0))
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v) ?? 0, index.get(w) ?? 0))
      }
    }
    if (low.get(v) === index.get(v)) {
      const group: string[] = []
      let w: string | undefined
      do {
        w = stack.pop()
        if (w !== undefined) {
          onStack.delete(w)
          group.push(w)
        }
      } while (w !== undefined && w !== v)
      if (group.length > 1) {
        groups.push(group.sort())
      }
    }
  }
  for (const v of names) {
    if (!index.has(v)) {
      visit(v)
    }
  }
  return groups.sort(
    (a, b) => b.length - a.length || a.join().localeCompare(b.join()),
  )
}

/** Pairs of features that import each other directly, each pair once. */
export function mutualPairs(edges: Edge[]): [string, string][] {
  const has = new Set(edges.map((e) => `${e.from}\u0000${e.to}`))
  return edges
    .filter((e) => e.from < e.to && has.has(`${e.to}\u0000${e.from}`))
    .map((e): [string, string] => [e.from, e.to])
}

const nodeId = (id: string) => id.replace(/[^A-Za-z0-9]/g, '_')

function modelDiagram(layers: Layer[]): string {
  // Every permission, because an import permission isn't transitive. The
  // layers every layer may use are left out, and a layer that may use every
  // layer below it gets one arrow to the next, so the picture stays legible.
  const base = new Set(layers.filter((l) => l.base).map((l) => l.id))
  const drawn = layers.filter((l) => !base.has(l.id))
  const lines = ['flowchart TD']
  for (const l of drawn) {
    lines.push(`  ${nodeId(l.id)}["${l.name}"]`)
  }
  drawn.forEach((l, i) => {
    const below = drawn.slice(i + 1)
    if (below.length > 1 && below.every((b) => l.mayUse.includes(b.id))) {
      lines.push(
        `  ${nodeId(l.id)} ==>|everything below| ${nodeId(below[0]?.id ?? '')}`,
      )
      return
    }
    for (const to of l.mayUse.filter((id) => !base.has(id))) {
      lines.push(`  ${nodeId(l.id)} --> ${nodeId(to)}`)
    }
    for (const to of l.mayUseTypes ?? []) {
      lines.push(`  ${nodeId(l.id)} -.->|types| ${nodeId(to)}`)
    }
  })
  return ['```mermaid', ...lines, '```'].join('\n')
}

function actualDiagram(all: LayerEdge[], layers: Layer[]): string {
  const base = new Set(layers.filter((l) => l.base).map((l) => l.id))
  const edges = all
    .filter((e) => !base.has(e.to) || e.broken > 0)
    .map((e) => (base.has(e.to) ? { ...e, count: e.broken } : e))
  const used = new Set(edges.flatMap((e) => [e.from, e.to]))
  const lines = ['flowchart TD']
  for (const l of layers.filter((x) => used.has(x.id))) {
    lines.push(`  ${nodeId(l.id)}["${l.name}"]`)
  }
  // Mermaid numbers the links in the order they are written.
  const broken: number[] = []
  let link = 0
  for (const e of edges) {
    const allowed = e.count - e.broken
    if (allowed > 0) {
      lines.push(`  ${nodeId(e.from)} -->|${String(allowed)}| ${nodeId(e.to)}`)
      link += 1
    }
    if (e.broken > 0) {
      lines.push(
        `  ${nodeId(e.from)} -.->|${String(e.broken)}| ${nodeId(e.to)}`,
      )
      broken.push(link)
      link += 1
    }
  }
  if (broken.length > 0) {
    lines.push(`  linkStyle ${broken.join(',')} stroke:#c62828,color:#c62828`)
  }
  return ['```mermaid', ...lines, '```'].join('\n')
}

const layerName = (id: string, layers: Layer[]) =>
  layers.find((l) => l.id === id)?.name ?? id

export function architecturePage(
  deps: Dependency[],
  layers: Layer[] = LAYERS,
): string {
  const baseNames = layers
    .filter((l) => l.base)
    .map((l) => l.name)
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1')
  const order = (id: string) => layers.findIndex((l) => l.id === id)
  const edges = layerEdges(deps, layers).sort(
    (a, b) => order(a.from) - order(b.from) || order(a.to) - order(b.to),
  )
  const broken = violations(deps, layers)
  const features = featureEdges(deps)
  const groups = cycles(features)
  const pairs = mutualPairs(features)
  const featureNames = [
    ...new Set(features.flatMap((e) => [e.from, e.to])),
  ].sort()

  const brokenSection =
    broken.length === 0
      ? 'None: every import follows the layers.'
      : [
          `${String(broken.length)} imports go where the model doesn't allow.`,
          '',
          table(
            ['File', 'Imports', 'Layers', 'Type only'],
            broken.map((d) => [
              sourceLink(d.from, d.line),
              code(d.to),
              cell(
                `${layerName(layerOf(d.from, layers)?.id ?? '', layers)} → ${layerName(layerOf(d.to, layers)?.id ?? '', layers)}`,
              ),
              d.typeOnly ? 'yes' : '',
            ]),
          ),
        ].join('\n')

  const cycleSection =
    groups.length === 0
      ? 'None: the features import each other in one direction only.'
      : [
          'Features that reach each other through a chain of imports. A cycle is not an error; it shows where capabilities are tangled.',
          '',
          ...groups.map((g) => `- ${g.map(code).join(', ')}`),
          '',
          pairs.length === 0
            ? ''
            : [
                'Of these, the pairs that import each other directly:',
                '',
                ...pairs.map(([a, b]) => `- ${code(a)} ↔ ${code(b)}`),
              ].join('\n'),
        ].join('\n')

  return page(
    {
      title: 'Architecture',
      description:
        'The layers of src/, the directions in which they may import each other, and the imports as they are.',
      order: 0,
    },
    [
      'The app is split into layers. A file may import files of its own layer and of the layers its layer may use, never the other way. The model is written in `scripts/docs/architecture.ts` (`LAYERS`); the rest of this page is read from the imports in `src/` (tests and generated code left out).',
      '',
      "Within a feature the calls go from the UI to its server functions, from those to the server code and repositories, and everything may use the feature's pure domain code. The platform is the only layer that knows Cloudflare.",
      '',
      '## Layers',
      '',
      `An arrow means "may import", a dotted one "may import types from". A permission is not passed on: a layer may import only the layers it points to. A thick arrow means every layer below. ${baseNames}, which every layer may use, are left out.`,
      '',
      modelDiagram(layers),
      '',
      table(
        ['Layer', 'Files', 'What it holds'],
        layers.map((l) => [cell(l.name), code(l.files), cell(l.description)]),
      ),
      '',
      'What each layer may import, besides its own layer:',
      '',
      ...layers.map((l) => {
        const names = (ids: string[]) =>
          ids.map((id) => layerName(id, layers)).join(', ')
        const types =
          (l.mayUseTypes ?? []).length > 0
            ? `; types only from ${names(l.mayUseTypes ?? [])}`
            : ''
        return `- **${l.name}:** ${names(l.mayUse) || 'nothing'}${types}`
      }),
      '',
      '## Imports between layers',
      '',
      `The imports as they are, counted per pair of layers. A dashed red arrow counts the imports that go against the model. The arrows to ${baseNames} are left out of the diagram; the table below has them all.`,
      '',
      actualDiagram(edges, layers),
      '',
      table(
        ['From', 'To', 'Imports', 'Against the model'],
        edges.map((e) => [
          cell(layerName(e.from, layers)),
          cell(layerName(e.to, layers)),
          String(e.count),
          e.broken === 0 ? '' : String(e.broken),
        ]),
      ),
      '',
      '## Imports against the layers',
      '',
      brokenSection,
      '',
      '## Imports between features',
      '',
      'How many imports each feature folder has from the others (rows import columns).',
      '',
      table(
        ['', ...featureNames.map(code)],
        featureNames.map((from) => [
          code(from),
          ...featureNames.map((to) => {
            const count = features.find(
              (e) => e.from === from && e.to === to,
            )?.count
            return count === undefined ? '' : String(count)
          }),
        ]),
      ),
      '',
      '### Cycles',
      '',
      cycleSection,
    ].join('\n'),
  )
}
