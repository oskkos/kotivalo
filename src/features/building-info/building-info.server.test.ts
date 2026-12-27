import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { createDb } from '#/server/platform/db.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  buildingInfoRepository,
  type BuildingContactDetails,
} from './building-info.repository.server'
import {
  addContact,
  getContact,
  getNewContact,
  getNotes,
  removeContact,
  saveNotes,
  updateContact,
  type BuildingInfoDeps,
} from './building-info.server'
import {
  addContactInput,
  MAX_BUILDING_CONTACTS,
  saveNotesInput,
  updateContactInput,
} from './schemas'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 11, 27, 10, 0, 0))
let logLines: LogLine[] = []
let kuusikuja = ''
let koivupolku = ''

function deps(userId: string): BuildingInfoDeps {
  const capture = createCaptureLogger()
  logLines = capture.lines
  return {
    userId,
    buildingInfo: buildingInfoRepository(db),
    properties: propertyRepository(db),
    sharing: sharingRepository(db),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

/** The details as the server function receives them: parsed by the schema. */
function details(input: Record<string, unknown>): BuildingContactDetails {
  const parsed = addContactInput.parse({ propertyId: 'x', ...input })
  return {
    kind: parsed.kind,
    name: parsed.name,
    phone: parsed.phone,
    onCallPhone: parsed.onCallPhone,
    email: parsed.email,
    websiteUrl: parsed.websiteUrl,
    faultReportUrl: parsed.faultReportUrl,
  }
}

const talohuolto = {
  kind: 'maintenance',
  name: 'Tampereen Talohuolto',
  phone: '03 123 4567',
  onCallPhone: '0400 123 456',
}

const manager = {
  kind: 'property_manager',
  name: 'Isännöinti Virtanen',
  phone: '03 765 4321',
}

async function addFlat(userId: string, address: string): Promise<string> {
  return (
    await propertyRepository(db).create(
      userId,
      {
        streetAddress: address,
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2022-06-12',
    )
  ).id
}

async function addMember(userId: string, propertyId: string) {
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, 'member', ?)",
  )
    .bind(propertyId, userId, now.getTime())
    .run()
}

beforeEach(async () => {
  await emptyTables(
    'building_contacts',
    'building_notes',
    'property_changes',
    'ownership_periods',
    'plus_subscriptions',
    'property_access',
    'properties',
    'user',
  )
  for (const id of ['annika', 'liisa', 'pekka']) {
    await addTestUser(id)
  }
  await grantPlus('annika')
  kuusikuja = await addFlat('annika', 'Kuusikuja 3 B 12')
  koivupolku = await addFlat('annika', 'Koivupolku 7 A 4')
  await addMember('liisa', kuusikuja)
})

describe('Adding a building contact', () => {
  test('Adding the maintenance company', async () => {
    const result = await addContact(
      deps('annika'),
      kuusikuja,
      details(talohuolto),
    )
    expect(result).toMatchObject({ ok: true })
    expect(await buildingInfoRepository(db).contacts(kuusikuja)).toMatchObject([
      { name: 'Tampereen Talohuolto', onCallPhone: '0400 123 456' },
    ])
  })

  test('The eleventh contact is refused', async () => {
    for (let n = 0; n < MAX_BUILDING_CONTACTS; n += 1) {
      expect(
        await addContact(deps('annika'), kuusikuja, details(talohuolto)),
      ).toMatchObject({ ok: true })
    }
    expect(
      await addContact(deps('annika'), kuusikuja, details(talohuolto)),
    ).toEqual({ ok: false, reason: 'building_contact_limit' })
    expect(await buildingInfoRepository(db).count(kuusikuja)).toBe(10)
    expect(logLines).toEqual([
      expect.objectContaining({
        level: 'warn',
        event: 'building_info.contact_limit_reached',
        propertyId: kuusikuja,
      }),
    ])
    // The other flat has room.
    expect(
      await addContact(deps('annika'), koivupolku, details(talohuolto)),
    ).toMatchObject({ ok: true })
  })
})

describe('Changing and removing a building contact', () => {
  async function added(input: Record<string, unknown> = talohuolto) {
    const result = await addContact(deps('annika'), kuusikuja, details(input))
    if (!result.ok) {
      throw new Error(result.reason)
    }
    return result.id
  }

  test('Changing the on-call number', async () => {
    const id = await added()
    const result = await updateContact(
      deps('annika'),
      kuusikuja,
      id,
      details({ ...talohuolto, onCallPhone: '0400 654 321' }),
    )
    expect(result).toEqual({ ok: true })
    expect(
      await buildingInfoRepository(db).contact(kuusikuja, id),
    ).toMatchObject({ onCallPhone: '0400 654 321' })
  })

  test('Changing the kind drops the on-call number', async () => {
    const id = await added()
    const changed = updateContactInput.parse({
      ...talohuolto,
      propertyId: kuusikuja,
      contactId: id,
      kind: 'property_manager',
    })
    const { propertyId, contactId, ...fields } = changed
    expect(
      await updateContact(deps('annika'), propertyId, contactId, fields),
    ).toEqual({ ok: true })
    expect(
      await buildingInfoRepository(db).contact(kuusikuja, id),
    ).toMatchObject({
      kind: 'property_manager',
      phone: '03 123 4567',
      onCallPhone: null,
    })
  })

  test('Removing a contact', async () => {
    const id = await added()
    expect(await removeContact(deps('annika'), kuusikuja, id)).toEqual({
      ok: true,
    })
    expect(await buildingInfoRepository(db).count(kuusikuja)).toBe(0)
    expect(await removeContact(deps('annika'), kuusikuja, id)).toEqual({
      ok: false,
      reason: 'building_contact_not_found',
    })
  })

  test("A contact through another flat's address", async () => {
    const id = await added()
    const changed = details({ ...talohuolto, onCallPhone: '0400 654 321' })

    // Annika has access to both flats, and sends the id of the first one's
    // contact with the other's address.
    expect(
      await updateContact(deps('annika'), koivupolku, id, changed),
    ).toEqual({
      ok: false,
      reason: 'building_contact_not_found',
    })
    expect(await removeContact(deps('annika'), koivupolku, id)).toEqual({
      ok: false,
      reason: 'building_contact_not_found',
    })
    expect(await getContact(deps('annika'), koivupolku, id)).toEqual({
      ok: false,
      reason: 'building_contact_not_found',
    })
    expect(
      await buildingInfoRepository(db).contact(kuusikuja, id),
    ).toMatchObject({ onCallPhone: '0400 123 456' })
  })
})

describe('Notes about the building', () => {
  test('Writing notes', async () => {
    const parsed = saveNotesInput.parse({
      propertyId: kuusikuja,
      sauna: 'Vuoro lauantaisin klo 18',
      laundry: '',
      waste: '',
      parking: 'Paikka 14, avain huoltoyhtiöltä',
    })
    const notes = {
      sauna: parsed.sauna,
      laundry: parsed.laundry,
      waste: parsed.waste,
      parking: parsed.parking,
      other: parsed.other,
    }
    expect(await saveNotes(deps('annika'), kuusikuja, notes)).toEqual({
      ok: true,
    })
    const read = await getNotes(deps('liisa'), kuusikuja)
    expect(read).toMatchObject({
      ok: true,
      notes: { sauna: 'Vuoro lauantaisin klo 18', laundry: null },
    })
  })

  test('A flat without notes opens the form empty', async () => {
    expect(await getNotes(deps('annika'), kuusikuja)).toMatchObject({
      ok: true,
      notes: null,
    })
  })
})

describe('Who may see and change the building info', () => {
  test('A member changes the building info', async () => {
    const result = await addContact(deps('liisa'), kuusikuja, details(manager))
    expect(result).toMatchObject({ ok: true })
    expect(await buildingInfoRepository(db).contacts(kuusikuja)).toHaveLength(1)
  })

  test('The building info of a read-only flat', async () => {
    // Jussi owns two flats and his Plus ended: neither is covered or kept,
    // so he may not record on either.
    await addTestUser('jussi')
    await grantPlus('jussi')
    const first = await addFlat('jussi', 'Mäntytie 2 C 31')
    const second = await addFlat('jussi', 'Pihlajatie 5')
    await removePlus('jussi')
    const noNotes = {
      sauna: 'Lauantaisin',
      laundry: null,
      waste: null,
      parking: null,
      other: null,
    }
    for (const flat of [first, second]) {
      expect(
        await addContact(deps('jussi'), flat, details(manager)),
      ).toMatchObject({ ok: true })
      expect(await saveNotes(deps('jussi'), flat, noNotes)).toEqual({
        ok: true,
      })
      expect(await buildingInfoRepository(db).count(flat)).toBe(1)
    }
  })

  test('The building info of an archived flat', async () => {
    await env.DB.prepare(
      'UPDATE property_access SET archived_at = ? WHERE property_id = ? AND user_id = ?',
    )
      .bind(now.getTime(), kuusikuja, 'annika')
      .run()
    expect(
      await addContact(deps('annika'), kuusikuja, details(manager)),
    ).toMatchObject({ ok: true })
  })

  test("Another user can't reach the building info", async () => {
    const id = (await addContact(
      deps('annika'),
      kuusikuja,
      details(talohuolto),
    )) as { id: string }
    const gone = { ok: false, reason: 'property_not_found' }
    const pekka = deps('pekka')

    expect(await getNewContact(pekka, kuusikuja)).toEqual(gone)
    expect(await getContact(pekka, kuusikuja, id.id)).toEqual(gone)
    expect(await getNotes(pekka, kuusikuja)).toEqual(gone)
    expect(await addContact(pekka, kuusikuja, details(manager))).toEqual(gone)
    expect(
      await updateContact(pekka, kuusikuja, id.id, details(manager)),
    ).toEqual(gone)
    expect(await removeContact(pekka, kuusikuja, id.id)).toEqual(gone)
    expect(
      await saveNotes(pekka, kuusikuja, {
        sauna: 'x',
        laundry: null,
        waste: null,
        parking: null,
        other: null,
      }),
    ).toEqual(gone)
    // The same answer for a flat that doesn't exist.
    expect(await addContact(pekka, 'missing', details(manager))).toEqual(gone)

    expect(await buildingInfoRepository(db).contacts(kuusikuja)).toMatchObject([
      { name: 'Tampereen Talohuolto' },
    ])
    expect(await buildingInfoRepository(db).notes(kuusikuja)).toBeUndefined()
  })

  test("A former owner can't see the building info", async () => {
    // Annika's access to the flat ended: she only appears in its history.
    await env.DB.prepare(
      'DELETE FROM property_access WHERE property_id = ? AND user_id = ?',
    )
      .bind(koivupolku, 'annika')
      .run()
    expect(await getNewContact(deps('annika'), koivupolku)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    expect(await getNotes(deps('annika'), koivupolku)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe("Recording a flat's changes", () => {
  test('A changed contact is recorded', async () => {
    const added = (await addContact(
      deps('liisa'),
      kuusikuja,
      details(talohuolto),
    )) as { id: string }
    await updateContact(
      deps('liisa'),
      kuusikuja,
      added.id,
      details({ ...talohuolto, name: 'Talohuolto Oy' }),
    )
    await saveNotes(deps('liisa'), kuusikuja, {
      sauna: 'Lauantaisin',
      laundry: null,
      waste: null,
      parking: null,
      other: null,
    })
    await removeContact(deps('liisa'), kuusikuja, added.id)

    expect(await recordedChanges(kuusikuja)).toEqual([
      ['building_info.contact_added', null, 'liisa'],
      ['building_info.contact_changed', null, 'liisa'],
      ['building_info.notes_changed', null, 'liisa'],
      ['building_info.contact_removed', null, 'liisa'],
    ])
  })

  test('The log lines have no names, numbers or texts', async () => {
    const capture = deps('annika')
    const added = (await addContact(
      capture,
      kuusikuja,
      details({ ...talohuolto, email: 'huolto@example.fi' }),
    )) as { id: string }
    await updateContact(capture, kuusikuja, added.id, details(manager))
    await saveNotes(capture, kuusikuja, {
      sauna: 'Vuoro lauantaisin',
      laundry: null,
      waste: null,
      parking: null,
      other: null,
    })
    await removeContact(capture, kuusikuja, added.id)

    expect(logLines.map((line) => line.event)).toEqual([
      'building_info.contact_added',
      'building_info.contact_changed',
      'building_info.notes_changed',
      'building_info.contact_removed',
    ])
    const text = JSON.stringify(logLines)
    for (const secret of [
      'Talohuolto',
      'Virtanen',
      '123 4567',
      '0400',
      'huolto@example.fi',
      'lauantaisin',
    ]) {
      expect(text).not.toContain(secret)
    }
  })
})
