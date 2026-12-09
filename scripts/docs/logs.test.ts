import { describe, expect, test } from 'vitest'
import { findLogCalls, logEvents, logEventsPage } from './logs.ts'

const server = {
  path: 'src/features/properties/properties.server.ts',
  text: `
export async function createProperty(deps) {
  deps.log.info('property.created', { propertyId: id })
  options.log?.warn('property.limit_reached', { ...ids, count })
  try {
  } catch (error) {
    log.error(
      'property.save_failed',
      { propertyId },
      error,
    )
  }
  console.info(json)
  log.info('not an event name')
}
`,
}
const client = {
  path: 'src/features/properties/PropertyForm.tsx',
  text: `
export function PropertyForm() {
  const save = () => clientLog.error('property.save_failed', { reason })
  return <form onSubmit={save} />
}
`,
}

describe('Log events page', () => {
  const calls = findLogCalls([server, client])

  test('finds the log calls with their level, source, fields and line', () => {
    expect(calls).toEqual([
      {
        event: 'property.save_failed',
        level: 'error',
        source: 'client',
        fields: ['reason'],
        withError: false,
        file: client.path,
        line: 3,
      },
      {
        event: 'property.created',
        level: 'info',
        source: 'server',
        fields: ['propertyId'],
        withError: false,
        file: server.path,
        line: 3,
      },
      {
        event: 'property.limit_reached',
        level: 'warn',
        source: 'server',
        fields: ['...ids', 'count'],
        withError: false,
        file: server.path,
        line: 4,
      },
      {
        event: 'property.save_failed',
        level: 'error',
        source: 'server',
        fields: ['propertyId'],
        withError: true,
        file: server.path,
        line: 7,
      },
    ])
  })

  test('finds the changes logged through recordChange as info, without the subject id', () => {
    const found = findLogCalls([
      {
        path: 'src/features/documents/documents.server.ts',
        text: `
export async function addDocument(deps) {
  await recordChange(deps, 'document.added', {
    propertyId,
    documentId: id,
    subjectId: id,
  })
}
`,
      },
    ])

    expect(found).toEqual([
      {
        event: 'document.added',
        level: 'info',
        source: 'server',
        fields: ['propertyId', 'documentId'],
        withError: false,
        recorded: true,
        file: 'src/features/documents/documents.server.ts',
        line: 3,
      },
    ])
  })

  test('finds both events of a condition', () => {
    const found = findLogCalls([
      {
        path: 'src/features/tenancies/tenancies.server.ts',
        text: `
deps.log.info(corrects ? 'tenancy.rent_corrected' : 'tenancy.rent_changed', { propertyId })
await recordChange(deps, previous ? 'usage_charge.change_undone' : 'usage_charge.removed', { propertyId })
log.info(flag ? 'not an event' : 'also not', {})
`,
      },
    ])

    expect(found.map((c) => [c.event, c.level, c.line, c.recorded])).toEqual([
      ['tenancy.rent_corrected', 'info', 2, undefined],
      ['tenancy.rent_changed', 'info', 2, undefined],
      ['usage_charge.change_undone', 'info', 3, true],
      ['usage_charge.removed', 'info', 3, true],
    ])
  })

  test('leaves out tests and calls that are not events', () => {
    expect(
      findLogCalls([
        {
          path: 'src/a.test.ts',
          text: "log.info('property.created', {})",
        },
      ]),
    ).toEqual([])
    expect(calls.map((c) => c.event)).not.toContain('not an event name')
  })

  test('groups the calls by event', () => {
    const events = logEvents(calls)
    expect(events.map((e) => e.event)).toEqual([
      'property.created',
      'property.limit_reached',
      'property.save_failed',
    ])
    expect(events[2]).toMatchObject({
      levels: ['error'],
      sources: ['server', 'client'],
      // In the calls' order: PropertyForm.tsx sorts before properties.server.ts.
      fields: ['reason', 'propertyId'],
      withError: true,
    })
    expect(events[2]?.calls).toHaveLength(2)
  })

  test('the page marks the error events, which raise an alert', () => {
    const page = logEventsPage(logEvents(calls))
    expect(page).toContain('becomes a Cloudflare Workers Issue')
    expect(page).toContain(
      '- [`property.save_failed`](#property) (server, client)',
    )
    expect(page).not.toContain('- [`property.created`]')
    expect(page).toContain('## property')
    expect(page).toContain('| **error** |')
  })
})
