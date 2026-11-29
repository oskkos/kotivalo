import { describe, expect, test } from 'vitest'
import {
  findRoutes,
  findServerFunctions,
  routesPage,
  urlPath,
} from './routes.ts'

const files = [
  {
    path: 'src/routes/_authed.tsx',
    text: "export const Route = createFileRoute('/_authed')({ beforeLoad, component: Layout })",
  },
  {
    path: 'src/routes/_authed/index.tsx',
    text: "export const Route = createFileRoute('/_authed/')({ component: Flats })",
  },
  {
    path: 'src/routes/_authed/properties/$propertyId/index.tsx',
    text: "export const Route = createFileRoute('/_authed/properties/$propertyId/')({ component: Details })",
  },
  {
    path: 'src/routes/sign-in.tsx',
    text: "export const Route = createFileRoute('/sign-in')({ component: SignIn })",
  },
  {
    path: 'src/routes/api/log.ts',
    text: "export const Route = createFileRoute('/api/log')({ server: { handlers: { POST: async () => new Response() } } })",
  },
  {
    path: 'src/routes/sign-in.test.tsx',
    text: "createFileRoute('/test-only')({})",
  },
  {
    path: 'src/features/properties/functions.ts',
    text: `
export const listProperties = createServerFn({ method: 'GET' }).handler(
  async () => list(),
)

export const createProperty = createServerFn({ method: 'POST' })
  .inputValidator(newPropertyInput)
  .handler(async ({ data }) => create(data))
`,
  },
  {
    path: 'src/features/authentication/functions.ts',
    text: "export const signOut = createServerFn({ method: 'POST' }).handler(() => out())",
  },
]

describe('Routes page', () => {
  test('a route id becomes its URL path', () => {
    expect(urlPath('/_authed/')).toBe('/')
    expect(urlPath('/_authed/properties/$propertyId/')).toBe(
      '/properties/$propertyId',
    )
    expect(urlPath('/sign-in')).toBe('/sign-in')
  })

  test('finds pages, layouts and server routes', () => {
    expect(findRoutes(files)).toEqual([
      {
        id: '/_authed',
        path: '/',
        kind: 'layout',
        signedIn: false,
        methods: [],
        file: 'src/routes/_authed.tsx',
      },
      {
        id: '/_authed/',
        path: '/',
        kind: 'page',
        signedIn: true,
        methods: [],
        file: 'src/routes/_authed/index.tsx',
      },
      {
        id: '/_authed/properties/$propertyId/',
        path: '/properties/$propertyId',
        kind: 'page',
        signedIn: true,
        methods: [],
        file: 'src/routes/_authed/properties/$propertyId/index.tsx',
      },
      {
        id: '/api/log',
        path: '/api/log',
        kind: 'server',
        signedIn: false,
        methods: ['POST'],
        file: 'src/routes/api/log.ts',
      },
      {
        id: '/sign-in',
        path: '/sign-in',
        kind: 'page',
        signedIn: false,
        methods: [],
        file: 'src/routes/sign-in.tsx',
      },
    ])
  })

  test('finds the server functions with their method and input', () => {
    expect(findServerFunctions(files)).toEqual([
      {
        name: 'signOut',
        method: 'POST',
        input: undefined,
        feature: 'authentication',
        file: 'src/features/authentication/functions.ts',
        line: 1,
      },
      {
        name: 'createProperty',
        method: 'POST',
        input: 'newPropertyInput',
        feature: 'properties',
        file: 'src/features/properties/functions.ts',
        line: 6,
      },
      {
        name: 'listProperties',
        method: 'GET',
        input: undefined,
        feature: 'properties',
        file: 'src/features/properties/functions.ts',
        line: 2,
      },
    ])
  })

  test('the page separates functions that change data from reads', () => {
    const page = routesPage(findRoutes(files), findServerFunctions(files))
    expect(page).toContain(
      '3 pages, 1 server routes and 3 server functions, 2 of which change data.',
    )
    expect(page).toMatch(
      /### properties\n\n\*\*Change data \(POST\)\*\*\n\n.*\n.*\n\| `createProperty` \|/,
    )
    expect(page).toContain('**Read (GET)**')
    expect(page).toContain('| `/properties/$propertyId` | needed |')
    expect(page).toContain('| `/sign-in` |  |')
  })
})
