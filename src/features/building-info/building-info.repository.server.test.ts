import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import { emptyTables } from '#/test/users.server'
import {
  buildingInfoRepository,
  type BuildingContactDetails,
} from './building-info.repository.server'

const repository = buildingInfoRepository(createDb(env.DB))
const now = new Date(Date.UTC(2026, 11, 27, 12, 0, 0))

const talohuolto: BuildingContactDetails = {
  kind: 'maintenance',
  name: 'Tampereen Talohuolto',
  phone: '03 123 4567',
  onCallPhone: '0400 123 456',
  email: null,
  websiteUrl: null,
  faultReportUrl: 'https://viat.example.fi/uusi',
}

async function addFlat(id: string) {
  await env.DB.prepare(
    `INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at)
     VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)`,
  )
    .bind(id)
    .run()
}

beforeEach(async () => {
  await emptyTables('building_contacts', 'building_notes', 'properties')
  await addFlat('kuusikuja')
  await addFlat('koivupolku')
})

describe('buildingInfoRepository', () => {
  test('adds a contact and reads it back', async () => {
    const id = await repository.add('kuusikuja', talohuolto, 10, now)
    expect(id).not.toBeNull()
    expect(await repository.contact('kuusikuja', id ?? '')).toEqual({
      ...talohuolto,
      id,
      createdAt: now,
    })
    expect(await repository.contacts('kuusikuja')).toHaveLength(1)
    expect(await repository.contacts('koivupolku')).toEqual([])
    expect(await repository.count('kuusikuja')).toBe(1)
  })

  test('refuses a contact beyond the limit, of that flat only', async () => {
    for (let n = 0; n < 3; n += 1) {
      expect(
        await repository.add('kuusikuja', talohuolto, 3, now),
      ).not.toBeNull()
    }
    expect(await repository.add('kuusikuja', talohuolto, 3, now)).toBeNull()
    expect(await repository.count('kuusikuja')).toBe(3)
    // Another flat has its own count.
    expect(
      await repository.add('koivupolku', talohuolto, 3, now),
    ).not.toBeNull()
  })

  test('adds nothing to a flat that does not exist', async () => {
    expect(await repository.add('missing', talohuolto, 10, now)).toBeNull()
  })

  test('replaces the details of a contact, not those of another flat', async () => {
    const id = (await repository.add('kuusikuja', talohuolto, 10, now)) ?? ''
    const later = new Date(now.getTime() + 60_000)
    const changed: BuildingContactDetails = {
      ...talohuolto,
      onCallPhone: '0400 654 321',
      faultReportUrl: null,
    }

    // Through another flat's id nothing changes.
    expect(await repository.update('koivupolku', id, changed, later)).toBe(
      false,
    )
    expect(await repository.contact('kuusikuja', id)).toMatchObject({
      onCallPhone: '0400 123 456',
    })

    expect(await repository.update('kuusikuja', id, changed, later)).toBe(true)
    expect(await repository.contact('kuusikuja', id)).toEqual({
      ...changed,
      id,
      createdAt: now,
    })
    expect(
      await repository.update('kuusikuja', 'missing', changed, later),
    ).toBe(false)
  })

  test('removes a contact of the flat only', async () => {
    const id = (await repository.add('kuusikuja', talohuolto, 10, now)) ?? ''
    expect(await repository.remove('koivupolku', id)).toBe(false)
    expect(await repository.count('kuusikuja')).toBe(1)
    expect(await repository.remove('kuusikuja', id)).toBe(true)
    expect(await repository.remove('kuusikuja', id)).toBe(false)
    expect(await repository.count('kuusikuja')).toBe(0)
  })

  test('saves the notes with one row a flat', async () => {
    expect(await repository.notes('kuusikuja')).toBeUndefined()

    await repository.saveNotes(
      'kuusikuja',
      {
        sauna: 'Vuoro lauantaisin klo 18',
        laundry: null,
        waste: null,
        parking: 'Paikka 14',
        other: null,
      },
      now,
    )
    await repository.saveNotes(
      'kuusikuja',
      {
        sauna: null,
        laundry: 'Varaus ilmoitustaululla',
        waste: null,
        parking: 'Paikka 14',
        other: null,
      },
      now,
    )

    expect(await repository.notes('kuusikuja')).toEqual({
      sauna: null,
      laundry: 'Varaus ilmoitustaululla',
      waste: null,
      parking: 'Paikka 14',
      other: null,
    })
    expect(await repository.notes('koivupolku')).toBeUndefined()
    const { results } = await env.DB.prepare(
      'SELECT property_id FROM building_notes',
    ).all()
    expect(results).toHaveLength(1)
  })
})
