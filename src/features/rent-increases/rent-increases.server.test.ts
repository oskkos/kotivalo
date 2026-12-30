import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { ignoreChangeNotifications } from '#/test/change-notifications'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { grantPlus, removePlus } from '#/test/plus'
import { tenantNamed } from '#/test/tenants'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  getRentIncrease,
  removeRentIncreaseTerms,
  setRentIncreaseTerms,
  type RentIncreaseDeps,
} from './rent-increases.server'
import type { TermsWrite } from './terms'
import { rentIncreaseTermsRepository } from './terms.repository.server'

const db = createDb(env.DB)
// 30 December 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 11, 30, 10, 0, 0))

let capture = createCaptureLogger()
let figures: { month: string; figure: number }[] = []
let flat = ''
let other = ''
let tenancy = ''
let otherTenancy = ''

function deps(userId = 'annika'): RentIncreaseDeps {
  return {
    userId,
    sharing: sharingRepository(db),
    tenancies: tenancyRepository(db),
    terms: rentIncreaseTermsRepository(db),
    indexFigures: () => Promise.resolve(figures),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

const details = (streetAddress: string) => ({
  streetAddress,
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2 as const,
  floorArea: 485,
})

const aino: TenancyFields = {
  tenants: [tenantNamed('Aino Koski')],
  contractType: 'open_ended',
  contractMade: '2023-12-01',
  validFrom: '2024-01-01',
  termEnd: null,
  dueDay: 5,
}

const indexTerms: TermsWrite = {
  reviewMonth: 1,
  firstYear: 2028,
  method: 'index',
  percentage: null,
  referenceMonth: '2023-12-01',
  referenceFigure: 2316,
  referenceRent: 90000,
}

const percentageTerms: TermsWrite = {
  reviewMonth: 1,
  firstYear: 2028,
  method: 'percentage',
  percentage: 300,
  referenceMonth: null,
  referenceFigure: null,
  referenceRent: null,
}

async function addTenancy(propertyId: string) {
  const repo = tenancyRepository(db)
  const id = (await repo.create('annika', propertyId, aino, now)) ?? ''
  await repo.setRent({
    actorId: 'annika',
    propertyId,
    tenancyId: id,
    amount: 90000,
    from: '2024-01-01',
    latestStart: null,
  })
  return id
}

beforeEach(async () => {
  capture = createCaptureLogger()
  figures = []
  await emptyTables(
    'tenancies',
    'recurring_amounts',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  await grantPlus('annika')
  flat = (
    await propertyRepository(db).create(
      'annika',
      details('Kuusikuja 3 B 12'),
      now,
      '2024-01-01',
    )
  ).id
  other = (
    await propertyRepository(db).create(
      'annika',
      details('Koivupolku 7 A 4'),
      now,
      '2024-01-01',
    )
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', ?)",
  )
    .bind(flat, now.getTime())
    .run()
  tenancy = await addTenancy(flat)
  otherTenancy = await addTenancy(other)
})

const termsOf = async (id = tenancy) =>
  (await rentIncreaseTermsRepository(db).forTenancies([id]))[id]

describe('Setting rent increase terms', () => {
  test('Adding index terms', async () => {
    expect(
      await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms),
    ).toEqual({ ok: true })
    expect(await termsOf()).toEqual({ tenancyId: tenancy, ...indexTerms })
  })

  test('editing replaces the terms', async () => {
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    await setRentIncreaseTerms(deps(), flat, tenancy, percentageTerms)
    expect(await termsOf()).toEqual({ tenancyId: tenancy, ...percentageTerms })
  })

  test('Removing the terms', async () => {
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    expect(await removeRentIncreaseTerms(deps(), flat, tenancy)).toEqual({
      ok: true,
    })
    expect(await termsOf()).toBeUndefined()
  })

  test('removing a tenancy without terms succeeds and logs nothing', async () => {
    capture.lines.length = 0
    expect(await removeRentIncreaseTerms(deps(), flat, tenancy)).toEqual({
      ok: true,
    })
    expect(capture.lines).toEqual([])
  })

  test("A member without recording rights can't set terms", async () => {
    expect(
      await setRentIncreaseTerms(deps('jussi'), flat, tenancy, indexTerms),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(await termsOf()).toBeUndefined()
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    expect(await removeRentIncreaseTerms(deps('jussi'), flat, tenancy)).toEqual(
      { ok: false, reason: 'sharing_owner_only' },
    )
    expect(await termsOf()).toBeDefined()
  })

  test("Another flat's tenancy is not found for terms", async () => {
    expect(
      await setRentIncreaseTerms(deps(), flat, otherTenancy, indexTerms),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
    expect(await removeRentIncreaseTerms(deps(), flat, otherTenancy)).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
    expect(await termsOf(otherTenancy)).toBeUndefined()
  })

  test('a read-only flat refuses the terms', async () => {
    // Two flats without Plus: the free tier covers one.
    await removePlus('annika')
    const refused = await Promise.all([
      setRentIncreaseTerms(deps(), flat, tenancy, indexTerms),
      setRentIncreaseTerms(deps(), other, otherTenancy, indexTerms),
    ])
    expect(refused).toContainEqual({ ok: false, reason: 'flat_read_only' })
  })

  test('a stranger finds no flat', async () => {
    await addTestUser('liisa')
    expect(
      await setRentIncreaseTerms(deps('liisa'), flat, tenancy, indexTerms),
    ).toEqual({ ok: false, reason: 'property_not_found' })
  })

  test('Setting terms is logged', async () => {
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    await setRentIncreaseTerms(deps(), flat, tenancy, percentageTerms)
    await removeRentIncreaseTerms(deps(), flat, tenancy)
    const lines = capture.lines.filter((line) =>
      line.event.startsWith('rent_increase.'),
    )
    expect(lines.map((line) => [line.level, line.event])).toEqual([
      ['info', 'rent_increase.terms_added'],
      ['info', 'rent_increase.terms_edited'],
      ['info', 'rent_increase.terms_removed'],
    ])
    for (const line of lines) {
      expect(line).toMatchObject({ propertyId: flat, tenancyId: tenancy })
      // The ids and nothing of the values.
      expect(Object.keys(line).sort()).not.toEqual(
        expect.arrayContaining(['reviewMonth']),
      )
      expect(JSON.stringify(line)).not.toMatch(/2316|90000|2028/)
    }
  })
})

describe("Recording a flat's changes", () => {
  test('Rent increase terms are recorded', async () => {
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    const { results } = await env.DB.prepare(
      "SELECT * FROM property_changes WHERE kind LIKE 'rent_increase.%'",
    ).all()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      property_id: flat,
      actor_id: 'annika',
      kind: 'rent_increase.terms_added',
      subject_id: tenancy,
    })
    // The kind, the ids and the time, never the terms.
    expect(Object.keys(results[0] ?? {}).sort()).toEqual([
      'actor_id',
      'created_at',
      'id',
      'kind',
      'property_id',
      'subject_id',
    ])
  })
})

describe('Reading the terms and the figures', () => {
  const kept = [
    { month: '2025-11-01', figure: 2333 },
    { month: '2026-10-01', figure: 2412 },
    { month: '2026-11-01', figure: 2409 },
  ]

  test('a tenancy without terms, with no figures asked for', async () => {
    expect(await getRentIncrease(deps(), flat, tenancy, 'none')).toEqual({
      ok: true,
      canRecord: true,
      today: '2026-12-30',
      terms: null,
      figures: null,
    })
  })

  test('the terms and the recent figures', async () => {
    figures = kept
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    expect(await getRentIncrease(deps(), flat, tenancy, 'recent')).toEqual({
      ok: true,
      canRecord: true,
      today: '2026-12-30',
      terms: { tenancyId: tenancy, ...indexTerms },
      figures: {
        state: 'ready',
        latest: { month: '2026-11-01', figure: 2409 },
        yearEarlier: { month: '2025-11-01', figure: 2333 },
        previous: null,
        all: null,
      },
    })
  })

  test('every month for the terms form', async () => {
    figures = kept
    const result = await getRentIncrease(deps(), flat, tenancy, 'all')
    expect(result).toMatchObject({ figures: { state: 'ready', all: kept } })
  })

  test('no figures are read without index terms', async () => {
    let reads = 0
    const counting = {
      ...deps(),
      indexFigures: () => {
        reads += 1
        return Promise.resolve(kept)
      },
    }
    await setRentIncreaseTerms(deps(), flat, tenancy, percentageTerms)
    expect(
      await getRentIncrease(counting, flat, tenancy, 'recent'),
    ).toMatchObject({ ok: true, figures: null })
    expect(reads).toBe(0)
  })

  test('figures that could not be read', async () => {
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    expect(
      await getRentIncrease(deps(), flat, tenancy, 'recent'),
    ).toMatchObject({ ok: true, figures: { state: 'unavailable' } })
  })

  test('the figure the latest increase used', async () => {
    await setRentIncreaseTerms(deps(), flat, tenancy, indexTerms)
    figures = kept
    await env.DB.prepare(
      "UPDATE tenancy_rents SET index_month = '2026-05-01', index_figure = 2390 WHERE tenancy_id = ?",
    )
      .bind(tenancy)
      .run()
    const result = await getRentIncrease(deps(), flat, tenancy, 'recent')
    expect(result).toMatchObject({
      figures: { previous: { month: '2026-05-01', figure: 2390 } },
    })
  })

  test('a member sees the terms but cannot record', async () => {
    await setRentIncreaseTerms(deps(), flat, tenancy, percentageTerms)
    expect(
      await getRentIncrease(deps('jussi'), flat, tenancy, 'none'),
    ).toMatchObject({
      ok: true,
      canRecord: false,
      terms: { method: 'percentage' },
    })
  })

  test('another flat’s tenancy and a stranger are refused', async () => {
    expect(await getRentIncrease(deps(), flat, otherTenancy, 'none')).toEqual({
      ok: false,
      reason: 'tenancy_not_found',
    })
    await addTestUser('liisa')
    expect(await getRentIncrease(deps('liisa'), flat, tenancy, 'none')).toEqual(
      {
        ok: false,
        reason: 'property_not_found',
      },
    )
  })
})
