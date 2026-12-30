import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import { emptyTables } from '#/test/users.server'
import { indexFigureRepository } from './index-figure.repository.server'

const db = createDb(env.DB)
const repo = indexFigureRepository(db)

const monthsFrom = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const year = 2000 + Math.floor(i / 12)
    const month = String((i % 12) + 1).padStart(2, '0')
    return { month: `${String(year)}-${month}-01`, figure: 2000 + i }
  })

beforeEach(async () => {
  await emptyTables('index_figures')
})

describe('The index figures kept', () => {
  test('are read oldest first, and the latest on its own', async () => {
    await repo.upsert('cost_of_living_1951', [
      { month: '2026-11-01', figure: 2409 },
      { month: '2026-10-01', figure: 2404 },
    ])
    expect((await repo.all('cost_of_living_1951')).map((f) => f.month)).toEqual(
      ['2026-10-01', '2026-11-01'],
    )
    expect(await repo.latest('cost_of_living_1951')).toEqual({
      month: '2026-11-01',
      figure: 2409,
    })
  })

  test('nothing kept has no latest month', async () => {
    expect(await repo.latest('cost_of_living_1951')).toBeUndefined()
    expect(await repo.all('cost_of_living_1951')).toEqual([])
  })

  test("a month's figure is replaced when it is kept again", async () => {
    await repo.upsert('cost_of_living_1951', [
      { month: '2026-11-01', figure: 2409 },
    ])
    await repo.upsert('cost_of_living_1951', [
      { month: '2026-11-01', figure: 2410 },
      { month: '2026-12-01', figure: 2412 },
    ])
    expect(await repo.all('cost_of_living_1951')).toEqual([
      { month: '2026-11-01', figure: 2410 },
      { month: '2026-12-01', figure: 2412 },
    ])
  })

  test('more months than one statement takes are all kept', async () => {
    const figures = monthsFrom(900)
    await repo.upsert('cost_of_living_1951', figures)
    expect(await repo.all('cost_of_living_1951')).toEqual(figures)
  })

  test('no figures keep nothing', async () => {
    await repo.upsert('cost_of_living_1951', [])
    expect(await repo.all('cost_of_living_1951')).toEqual([])
  })
})
