import { describe, expect, test } from 'vitest'
import {
  architecturePage,
  cycles,
  featureEdges,
  findDependencies,
  findImports,
  layerEdges,
  mutualPairs,
  violations,
} from './architecture.ts'
import {
  featureOf,
  isAllowed,
  LAYERS,
  layerOf,
  resolveImport,
  type Dependency,
  type Layer,
} from './layers.ts'

const file = (path: string, text = '') => ({ path, text })

const dep = (from: string, to: string, typeOnly = false): Dependency => ({
  from,
  to,
  line: 1,
  typeOnly,
})

describe('LAYERS', () => {
  test.each([
    ['src/server.ts', 'entry'],
    ['src/routes/_authed/index.tsx', 'routes'],
    ['src/routeTree.gen.ts', 'routes'],
    ['src/features/properties/FlatDetailsPage.tsx', 'ui'],
    ['src/features/properties/functions.ts', 'functions'],
    ['src/features/properties/details.server.ts', 'feature-server'],
    ['src/features/properties/property.repository.server.ts', 'repositories'],
    ['src/features/tenancies/notice.ts', 'domain'],
    ['src/components/Page.tsx', 'components'],
    ['src/server/platform/context.server.ts', 'platform'],
    ['src/server/db/schema.ts', 'server'],
    ['src/lib/format.ts', 'lib'],
    ['src/theme/theme.ts', 'theme'],
    ['src/theme/roles.ts', 'theme'],
    ['src/theme/tokens.ts', 'tokens'],
    ['src/theme/theme-color.ts', 'tokens'],
    ['src/paraglide/messages', 'messages'],
  ])('%s is in %s', (path, layer) => {
    expect(layerOf(path)?.id).toBe(layer)
  })

  test('every layer may use only layers that exist', () => {
    const ids = new Set(LAYERS.map((l) => l.id))
    for (const l of LAYERS) {
      for (const id of [...l.mayUse, ...(l.mayUseTypes ?? [])]) {
        expect(ids.has(id), `${l.id} → ${id}`).toBe(true)
      }
    }
  })

  test('only the UI may use the theme; the server code may use the tokens', () => {
    const mayUseTheme = LAYERS.filter((l) => l.mayUse.includes('theme')).map(
      (l) => l.id,
    )
    expect(mayUseTheme).toEqual(['entry', 'routes', 'ui', 'components'])
    expect(layerOf('src/server/email/layout.ts')?.mayUse).toContain('tokens')
  })

  test('files outside the layers have none', () => {
    expect(layerOf('scripts/docs/architecture.ts')).toBeUndefined()
  })

  test('a feature is the folder under src/features/', () => {
    expect(featureOf('src/features/rent-payments/status.ts')).toBe(
      'rent-payments',
    )
    expect(featureOf('src/lib/format.ts')).toBeUndefined()
  })
})

describe('findImports', () => {
  test('finds imports, re-exports and import() calls with their lines', () => {
    const text = [
      "import { a } from '#/lib/a'",
      "import type { B } from './b'",
      "import { type C, type D } from './c'",
      "import { type E, f } from './e'",
      "export { g } from '../g'",
      "export type { H } from './h'",
      "const z = await import('./zip')",
      "import 'side-effect'",
    ].join('\n')
    expect(findImports(file('src/features/x/y.ts', text))).toEqual([
      { specifier: '#/lib/a', line: 1, typeOnly: false },
      { specifier: './b', line: 2, typeOnly: true },
      { specifier: './c', line: 3, typeOnly: true },
      { specifier: './e', line: 4, typeOnly: false },
      { specifier: '../g', line: 5, typeOnly: false },
      { specifier: './h', line: 6, typeOnly: true },
      { specifier: './zip', line: 7, typeOnly: false },
      { specifier: 'side-effect', line: 8, typeOnly: false },
    ])
  })
})

describe('resolveImport', () => {
  const paths = new Set([
    'src/lib/format.ts',
    'src/components/Page.tsx',
    'src/components/form/index.ts',
    'src/server/platform/body.server.ts',
  ])
  const exists = (p: string) => paths.has(p)

  test.each([
    ['src/routes/x.tsx', '#/lib/format', 'src/lib/format.ts'],
    ['src/components/NotFoundView.tsx', './Page', 'src/components/Page.tsx'],
    ['src/components/a/b.tsx', '../form', 'src/components/form/index.ts'],
    [
      'src/server.ts',
      './server/platform/body.server',
      'src/server/platform/body.server.ts',
    ],
    ['src/server.ts', './paraglide/server.js', 'src/paraglide/server'],
    ['src/lib/a.ts', '#/paraglide/messages.js', 'src/paraglide/messages'],
  ])('from %s, %s is %s', (from, specifier, to) => {
    expect(resolveImport(from, specifier, exists)).toBe(to)
  })

  test('a package or a missing file resolves to nothing', () => {
    expect(resolveImport('src/lib/a.ts', 'react', exists)).toBeUndefined()
    expect(resolveImport('src/lib/a.ts', './missing', exists)).toBeUndefined()
  })
})

describe('findDependencies', () => {
  test('lists the imports between files of src/, tests and packages left out', () => {
    const files = [
      file(
        'src/features/x/X.tsx',
        "import { a } from '#/lib/a'\nimport React from 'react'\nimport type { R } from './x.repository.server'",
      ),
      file('src/features/x/X.test.tsx', "import { a } from '#/lib/a'"),
      file('src/features/x/x.repository.server.ts'),
      file('src/lib/a.ts'),
    ]
    expect(findDependencies(files)).toEqual([
      dep('src/features/x/X.tsx', 'src/lib/a.ts'),
      {
        ...dep(
          'src/features/x/X.tsx',
          'src/features/x/x.repository.server.ts',
          true,
        ),
        line: 3,
      },
    ])
  })
})

describe('the imports against the layers', () => {
  const layers: Layer[] = [
    {
      id: 'ui',
      name: 'UI',
      files: 'ui/',
      match: /^ui\//,
      description: '',
      mayUse: ['lib'],
      mayUseTypes: ['db'],
    },
    {
      id: 'db',
      name: 'Database',
      files: 'db/',
      match: /^db\//,
      description: '',
      mayUse: ['lib'],
    },
    {
      id: 'lib',
      name: 'Library',
      files: 'lib/',
      match: /^lib\//,
      description: '',
      mayUse: [],
    },
  ]

  test('an import within a layer or to a layer it may use is allowed', () => {
    expect(isAllowed(dep('ui/a.ts', 'ui/b.ts'), layers)).toBe(true)
    expect(isAllowed(dep('ui/a.ts', 'lib/b.ts'), layers)).toBe(true)
    expect(isAllowed(dep('ui/a.ts', 'other/b.ts'), layers)).toBe(true)
  })

  test('types may come from a types-only layer, values may not', () => {
    expect(isAllowed(dep('ui/a.ts', 'db/b.ts', true), layers)).toBe(true)
    expect(isAllowed(dep('ui/a.ts', 'db/b.ts'), layers)).toBe(false)
  })

  test('an import upwards is against the model', () => {
    const deps = [dep('lib/a.ts', 'ui/b.ts'), dep('ui/b.ts', 'lib/a.ts')]
    expect(violations(deps, layers)).toEqual([dep('lib/a.ts', 'ui/b.ts')])
  })

  test('imports between layers are counted with those against the model', () => {
    const deps = [
      dep('ui/a.ts', 'db/x.ts', true),
      dep('ui/b.ts', 'db/x.ts'),
      dep('ui/b.ts', 'lib/x.ts'),
      dep('ui/b.ts', 'ui/a.ts'),
    ]
    expect(layerEdges(deps, layers)).toEqual([
      { from: 'ui', to: 'db', count: 2, broken: 1 },
      { from: 'ui', to: 'lib', count: 1, broken: 0 },
    ])
  })
})

describe('the imports between features', () => {
  const deps = [
    dep('src/features/a/x.ts', 'src/features/b/y.ts'),
    dep('src/features/a/x.ts', 'src/features/b/z.ts'),
    dep('src/features/b/y.ts', 'src/features/c/y.ts'),
    dep('src/features/c/y.ts', 'src/features/a/x.ts'),
    dep('src/features/c/y.ts', 'src/features/b/y.ts'),
    dep('src/features/d/y.ts', 'src/features/a/x.ts'),
    dep('src/features/d/y.ts', 'src/features/d/z.ts'),
    dep('src/features/d/y.ts', 'src/lib/z.ts'),
  ]

  test('are counted per pair of features', () => {
    expect(featureEdges(deps)).toEqual([
      { from: 'a', to: 'b', count: 2 },
      { from: 'b', to: 'c', count: 1 },
      { from: 'c', to: 'a', count: 1 },
      { from: 'c', to: 'b', count: 1 },
      { from: 'd', to: 'a', count: 1 },
    ])
  })

  test('cycles are the features that reach each other', () => {
    expect(cycles(featureEdges(deps))).toEqual([['a', 'b', 'c']])
  })

  test('mutual pairs import each other directly', () => {
    expect(mutualPairs(featureEdges(deps))).toEqual([['b', 'c']])
  })

  test('without cycles there are none', () => {
    expect(cycles([{ from: 'a', to: 'b', count: 1 }])).toEqual([])
  })
})

describe('architecturePage', () => {
  const deps = [
    dep('src/features/a/A.tsx', 'src/features/a/functions.ts'),
    dep('src/features/a/A.tsx', 'src/features/a/a.repository.server.ts', true),
    dep('src/lib/x.ts', 'src/server/db/schema.ts'),
    dep('src/features/a/a.ts', 'src/features/b/b.ts'),
    dep('src/features/b/b.ts', 'src/features/a/a.ts'),
  ]
  const text = architecturePage(deps)

  test('shows the model as a diagram and a table', () => {
    expect(text).toContain('title: "Architecture"')
    expect(text).toContain('```mermaid\nflowchart TD')
    expect(text).toContain('ui["Feature UI"]')
    expect(text).toContain('| Feature UI | `src/features/*/*.tsx` |')
    expect(text).toContain(
      '- **Feature UI:** Server functions, Feature domain, Shared components, Server core, Library, Theme, Design tokens, Messages; types only from Feature server code, Repositories',
    )
    expect(text).toContain('- **Messages:** nothing')
  })

  test('draws every permission, types-only ones dotted, none to the layers all use', () => {
    expect(text).toContain('  ui --> functions\n')
    expect(text).toContain('  routes ==>|everything below| ui\n')
    expect(text).not.toContain('  routes --> repositories\n')
    expect(text).not.toContain('lib["Library"]\n  tokens')
    expect(text).toContain('  ui -.->|types| repositories\n')
    expect(text).not.toContain('  ui --> lib\n')
  })

  test('draws the imports, those against the model dashed and red', () => {
    expect(text).toContain('ui -->|1| functions')
    expect(text).toContain('ui -->|1| repositories')
    expect(text).toContain('lib -.->|1| server')
    expect(text).toMatch(/linkStyle \d+ stroke:#c62828/)
  })

  test('leaves the arrows to the layers every layer uses out of the diagram, not the table', () => {
    const withLib = architecturePage([
      ...deps,
      dep('src/features/a/A.tsx', 'src/lib/format.ts'),
    ])
    expect(withLib).not.toContain('ui -->|1| lib')
    expect(withLib).toContain('| Feature UI | Library | 1 |  |')
    expect(withLib).toContain('| Library | Server core | 1 | 1 |')
  })

  test('lists the imports against the model with a link to the line', () => {
    expect(text).toContain('1 imports go where the model')
    expect(text).toContain(
      '[`src/lib/x.ts:1`](https://github.com/oskkos/kotivalo/blob/develop/src/lib/x.ts#L1) | `src/server/db/schema.ts` | Library → Server core |',
    )
  })

  test('shows the features, their cycles and mutual pairs', () => {
    expect(text).toContain('| `a` |  | 1 |')
    expect(text).toContain('- `a`, `b`')
    expect(text).toContain('- `a` ↔ `b`')
  })

  test('says when nothing is against the model', () => {
    const clean = architecturePage(deps.slice(0, 1))
    expect(clean).toContain('None: every import follows the layers.')
    expect(clean).toContain(
      'None: the features import each other in one direction only.',
    )
  })
})
