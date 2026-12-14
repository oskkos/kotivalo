import { describe, expect, test } from 'vitest'
import { changePayload, type ChangeNotice } from './notification'
import { changeTopic, TOPIC_LENGTH } from './topic'

const notice = (overrides: Partial<ChangeNotice> = {}): ChangeNotice => ({
  kind: 'transaction.created',
  actorName: 'Jussi',
  address: 'Koivupolku 7 A 4',
  group: { alert: true, count: 1 },
  propertyId: 'flat-1',
  actorId: 'jussi',
  ...overrides,
})

describe('The change notification', () => {
  test('An entry added by a co-owner', () => {
    expect(changePayload(notice(), 'fi')).toEqual({
      title: 'Kirjaus lisätty',
      body: 'Jussi · Koivupolku 7 A 4',
      path: '/properties/flat-1/changes',
      tag: 'change:flat-1:jussi',
      renotify: true,
    })
  })

  test("A new tenant without the tenant's name", () => {
    const payload = changePayload(notice({ kind: 'tenancy.created' }), 'fi')
    expect(payload.title).toBe('Vuokralainen lisätty')
    expect(payload.body).toBe('Jussi · Koivupolku 7 A 4')
    expect(JSON.stringify(payload)).not.toContain('Mikko')
  })

  test("The notification follows the recipient's language", () => {
    expect(changePayload(notice(), 'sv')).toMatchObject({
      title: 'Registrering tillagd',
      body: 'Jussi · Koivupolku 7 A 4',
    })
  })

  test('a later change of a session gives the count and replaces quietly', () => {
    const payload = changePayload(
      notice({ group: { alert: false, count: 3 } }),
      'fi',
    )
    expect(payload).toMatchObject({
      title: 'Jussi teki 3 muutosta',
      body: 'Koivupolku 7 A 4',
      tag: 'change:flat-1:jussi',
      renotify: false,
    })
    expect(
      changePayload(notice({ group: { alert: false, count: 2 } }), 'en').title,
    ).toBe('Jussi made 2 changes')
  })

  test('a deleted account shows as a deleted user', () => {
    expect(changePayload(notice({ actorName: null }), 'fi').body).toBe(
      'Poistettu käyttäjä · Koivupolku 7 A 4',
    )
  })

  test('the tag tells flats and people apart', () => {
    const tags = new Set([
      changePayload(notice(), 'fi').tag,
      changePayload(notice({ propertyId: 'flat-2' }), 'fi').tag,
      changePayload(notice({ actorId: 'liisa' }), 'fi').tag,
    ])
    expect(tags.size).toBe(3)
  })
})

describe('changeTopic', () => {
  test('is a short URL-safe hash of the flat and the person', async () => {
    const topic = await changeTopic('flat-1', 'jussi')
    expect(topic).toMatch(
      new RegExp(`^[A-Za-z0-9_-]{${String(TOPIC_LENGTH)}}$`),
    )
    expect(topic).toBe(await changeTopic('flat-1', 'jussi'))
    expect(topic).not.toBe(await changeTopic('flat-1', 'liisa'))
    expect(topic).not.toContain('flat')
  })
})
