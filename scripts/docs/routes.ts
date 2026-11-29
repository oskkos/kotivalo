// The routes page (#147): the pages and server routes in src/routes/ (each
// file's `createFileRoute('<id>')`), and the server functions
// (`createServerFn`) with their method and input schema.
import ts from 'typescript'
import { code, page, sourceLink, table } from './markdown.ts'
import {
  calleeName,
  chain,
  isAppSource,
  lineOf,
  nodes,
  syntaxTree,
  type SourceFile,
} from './source.ts'

export interface Route {
  /** The route id, e.g. `/_authed/flats/$propertyId/`. */
  id: string
  /** The URL path, e.g. `/flats/$propertyId`. */
  path: string
  kind: 'page' | 'server' | 'layout'
  /** Under the signed-in layout `_authed`. */
  signedIn: boolean
  /** The HTTP methods of a server route. */
  methods: string[]
  file: string
}

/** `/_authed/flats/$id/` → `/flats/$id`: pathless segments and the end `/` dropped. */
export function urlPath(id: string): string {
  const path = id
    .split('/')
    .filter((segment) => segment !== '' && !segment.startsWith('_'))
    .join('/')
  return `/${path}`
}

function objectKeys(expression: ts.Expression | undefined): string[] {
  return expression && ts.isObjectLiteralExpression(expression)
    ? expression.properties.map((p) => p.name?.getText() ?? '')
    : []
}

function property(
  object: ts.Expression | undefined,
  name: string,
): ts.Expression | undefined {
  if (!object || !ts.isObjectLiteralExpression(object)) {
    return undefined
  }
  const found = object.properties.find(
    (p): p is ts.PropertyAssignment =>
      ts.isPropertyAssignment(p) && p.name.getText() === name,
  )
  return found?.initializer
}

/** The file routes in src/routes/, in route id order. */
export function findRoutes(files: SourceFile[]): Route[] {
  const routes: Route[] = []
  for (const file of files) {
    if (!file.path.startsWith('src/routes/') || !isAppSource(file.path)) {
      continue
    }
    const tree = syntaxTree(file)
    for (const node of nodes(tree)) {
      // createFileRoute('<id>')({ … })
      if (
        !ts.isCallExpression(node) ||
        !ts.isCallExpression(node.expression) ||
        calleeName(node.expression) !== 'createFileRoute'
      ) {
        continue
      }
      const idArg = node.expression.arguments.at(0)
      if (!idArg || !ts.isStringLiteral(idArg)) {
        continue
      }
      const options = node.arguments.at(0)
      const keys = objectKeys(options)
      const handlers = property(property(options, 'server'), 'handlers')
      const id = idArg.text
      const lastSegment = id.split('/').filter(Boolean).at(-1) ?? ''
      routes.push({
        id,
        path: urlPath(id),
        // `/_authed` is the layout, `/_authed/` its index page.
        kind: keys.includes('server')
          ? 'server'
          : lastSegment.startsWith('_') && !id.endsWith('/')
            ? 'layout'
            : 'page',
        signedIn: id.startsWith('/_authed/'),
        methods: objectKeys(handlers),
        file: file.path,
      })
    }
  }
  return routes.sort((a, b) => (a.id < b.id ? -1 : 1))
}

export interface ServerFunction {
  name: string
  method: string
  /** The input schema given to `.validator()` / `.inputValidator()`. */
  input?: string
  /** The feature folder, e.g. `properties`, or the file's folder. */
  feature: string
  file: string
  line: number
}

function featureOf(path: string): string {
  const feature = /^src\/features\/([^/]+)\//.exec(path)
  return feature ? feature[1] : path.split('/').slice(1, -1).join('/')
}

/** `export const x = createServerFn({ method })…` in the app, by feature. */
export function findServerFunctions(files: SourceFile[]): ServerFunction[] {
  const found: ServerFunction[] = []
  for (const file of files.filter((f) => isAppSource(f.path))) {
    if (!file.text.includes('createServerFn')) {
      continue
    }
    const tree = syntaxTree(file)
    for (const node of nodes(tree)) {
      if (
        !ts.isVariableDeclaration(node) ||
        !ts.isIdentifier(node.name) ||
        !node.initializer
      ) {
        continue
      }
      const calls = chain(node.initializer)
      const base = calls.at(0)
      if (!base || calleeName(base) !== 'createServerFn') {
        continue
      }
      const method = property(base.arguments.at(0), 'method')
      const validator = calls.find((c) =>
        ['validator', 'inputValidator'].includes(calleeName(c)),
      )
      found.push({
        name: node.name.text,
        method: method && ts.isStringLiteral(method) ? method.text : 'GET',
        input: validator?.arguments.at(0)?.getText(tree),
        feature: featureOf(file.path),
        file: file.path,
        line: lineOf(node, tree),
      })
    }
  }
  return found.sort((a, b) =>
    a.feature === b.feature
      ? a.name < b.name
        ? -1
        : 1
      : a.feature < b.feature
        ? -1
        : 1,
  )
}

function functionTable(fns: ServerFunction[]): string {
  return table(
    ['Function', 'Input', 'Defined in'],
    fns.map((f) => [
      code(f.name),
      f.input ? code(f.input) : '',
      sourceLink(f.file, f.line),
    ]),
  )
}

export function routesPage(routes: Route[], fns: ServerFunction[]): string {
  const pages = routes.filter((r) => r.kind === 'page')
  const servers = routes.filter((r) => r.kind === 'server')
  const features = [...new Set(fns.map((f) => f.feature))]
  const changing = fns.filter((f) => f.method !== 'GET')
  const body = [
    `${String(pages.length)} pages, ${String(servers.length)} server routes and ${String(fns.length)} server functions, ${String(changing.length)} of which change data.`,
    '',
    '## Pages',
    '',
    'Pages under the pathless layout `_authed` need a signed-in user: its `beforeLoad` sends anyone else to `/sign-in`, and a user without a display name to `/welcome`.',
    '',
    table(
      ['Path', 'Sign-in', 'Route file'],
      pages.map((r) => [
        code(r.path),
        r.signedIn ? 'needed' : '',
        sourceLink(r.file),
      ]),
    ),
    '',
    '## Server routes',
    '',
    "Not covered by the server functions' same-origin check; each route checks what it needs itself.",
    '',
    table(
      ['Path', 'Methods', 'Route file'],
      servers.map((r) => [
        code(r.path),
        r.methods.join(', '),
        sourceLink(r.file),
      ]),
    ),
    '',
    '## Server functions',
    '',
    'Called by the UI through TanStack Start, same-origin only (`createCsrfMiddleware` in `src/start.ts`). Apart from signing in, a function that changes data (`POST`) checks the session itself: the signed-in layout protects pages, not endpoints. Expected failures return `{ ok: false, reason }` with a [reason code](/reference/reasons/).',
    ...features.flatMap((feature) => {
      const own = fns.filter((f) => f.feature === feature)
      const posts = own.filter((f) => f.method !== 'GET')
      const gets = own.filter((f) => f.method === 'GET')
      return [
        '',
        `### ${feature}`,
        ...(posts.length > 0
          ? ['', '**Change data (POST)**', '', functionTable(posts)]
          : []),
        ...(gets.length > 0
          ? ['', '**Read (GET)**', '', functionTable(gets)]
          : []),
      ]
    }),
  ].join('\n')
  return page(
    {
      title: 'Routes and server functions',
      description:
        'The pages, the server routes and the server functions, with which need a signed-in user and which change data.',
      order: 4,
    },
    body,
  )
}
