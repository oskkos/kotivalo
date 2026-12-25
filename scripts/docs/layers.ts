// The layers of src/ (#170, #171): the model of which layer may import
// which, and how an import is read against it. Shared by the architecture
// page (architecture.ts) and the ESLint rule (scripts/eslint/layers.ts), so
// the page and the lint never differ. No dependencies, because ESLint's
// config loads it.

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
      'feature-server',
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
      "Pure code of a capability: schemas, calculations, statuses, email and PDF builders. No database, no request. The PDF renderers draw with the shared sheet in src/components/pdf/, the one part of 'components' that is not UI.",
    mayUse: ['server', 'components', 'lib', 'tokens', 'messages'],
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
    files: 'src/server/{ai,auth,billing,db,email,files,log,push,pwa,seal}/',
    match: /^src\/server\//,
    description:
      'Portable server interfaces and helpers: the schema, period writes, the Auth, Billing, Ai, Seal, FileStorage and Logger interfaces, the email layout, the Web Push encryption and message types. The platform implements them, so they import from it only the type of the database (Db).',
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
