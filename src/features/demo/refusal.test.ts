import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { demoRefusalReason } from '#/lib/demo'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { AI_FUNCTIONS, READS_WITH_POST, refusalOf } from './refusal'
import { refuseInDemo } from './refuse.server'

const features = new URL('..', import.meta.url)
const source = readdirSync(features, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => {
    try {
      return readFileSync(
        new URL(`${entry.name}/functions.ts`, features),
        'utf8',
      )
    } catch {
      return ''
    }
  })
  .join('\n')

const refuse = (call: Partial<Parameters<typeof refuseInDemo>[0]>) => {
  const { log, lines } = createCaptureLogger()
  let thrown: unknown
  try {
    refuseInDemo(
      {
        demo: true,
        method: 'POST',
        name: 'createTransaction',
        cookie: 'kotivalo_demo=annika',
        ...call,
      },
      log,
    )
  } catch (error) {
    thrown = error
  }
  return { thrown, lines }
}

describe('The demo saves nothing', () => {
  test('A new server function is refused by default', () => {
    const { thrown } = refuse({ name: 'aFunctionNobodyListed' })

    expect(thrown).toBeInstanceOf(Response)
    expect((thrown as Response).status).toBe(403)
    expect(demoRefusalReason(thrown)).toBe('demo_read_only')
  })

  test('an AI function says so', () => {
    expect(demoRefusalReason(refuse({ name: 'askTaxQuestion' }).thrown)).toBe(
      'demo_no_ai',
    )
  })

  test('a read passes, and everything outside the demo', () => {
    expect(refusalOf('GET', 'listProperties')).toBeUndefined()
    expect(refuse({ name: 'getPushDevice' }).thrown).toBeUndefined()
    expect(refuse({ demo: false }).thrown).toBeUndefined()
  })

  test.each([...READS_WITH_POST, ...AI_FUNCTIONS])(
    'the listed %s is a server function',
    (name) => {
      expect(source).toContain(`export const ${name} = createServerFn(`)
    },
  )
})

describe("The demo's visits and refused changes are counted", () => {
  test('A refused change is counted without its content', () => {
    const { lines } = refuse({})

    expect(lines).toEqual([
      expect.objectContaining({
        event: 'demo.change_refused',
        function: 'createTransaction',
        role: 'annika',
      }),
    ])
  })
})
