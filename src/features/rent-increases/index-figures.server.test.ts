import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import {
  IndexError,
  type IndexFigure,
  type IndexSource,
} from '#/server/index-figures/index-figures'
import { createDb } from '#/server/platform/db.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { createStatfinSource } from '#/server/platform/index-source.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { emptyTables } from '#/test/users.server'
import { indexFigureRepository } from './index-figure.repository.server'
import { figuresFor, type FiguresDeps } from './index-figures.server'

const db = createDb(env.DB)
const repository = indexFigureRepository(db)

const figure = (month: string, value: number): IndexFigure => ({
  month: `${month}-01`,
  figure: value,
})

let capture = createCaptureLogger()
let clock = new Date(Date.UTC(2026, 11, 30, 10, 0, 0))
/** What the source answers, or the failure it throws; its calls are listed. */
let answer: IndexFigure[] | IndexError = []
let calls: (number | undefined)[] = []

const source = (cached = true): IndexSource => ({
  cached,
  read: (_series, months) => {
    calls.push(months)
    return answer instanceof IndexError
      ? Promise.reject(answer)
      : Promise.resolve(answer)
  },
})

function deps(cached = true): FiguresDeps {
  return {
    source: source(cached),
    figures: repository,
    consumeLimit: (key, rule) => consumeLimit(db, key, rule, clock),
    log: capture.log,
    now: () => clock,
  }
}

const on = (month: number, day: number, hour = 10) => {
  clock = new Date(Date.UTC(2027, month - 1, day, hour, 0, 0))
}

beforeEach(async () => {
  await emptyTables('index_figures', 'rate_limit')
  capture = createCaptureLogger()
  clock = new Date(Date.UTC(2026, 11, 30, 10, 0, 0))
  answer = []
  calls = []
})

describe('Cost-of-living index figures', () => {
  test('Figures kept are used', async () => {
    await repository.upsert('cost_of_living_1951', [
      figure('2026-10', 2412),
      figure('2026-11', 2409),
    ])
    expect((await figuresFor(deps())).map((f) => f.month)).toEqual([
      '2026-10-01',
      '2026-11-01',
    ])
    expect(calls).toEqual([])
  })

  test('Nothing kept reads every month, and keeps them', async () => {
    answer = [figure('2026-10', 2412), figure('2026-11', 2409)]
    expect(await figuresFor(deps())).toEqual(answer)
    expect(calls).toEqual([undefined])
    expect(await repository.all('cost_of_living_1951')).toEqual(answer)
  })

  test('A new month is read once published', async () => {
    await repository.upsert('cost_of_living_1951', [
      figure('2026-10', 2412),
      figure('2026-11', 2409),
    ])
    answer = [figure('2026-11', 2410), figure('2026-12', 2415)]
    on(1, 14)
    const got = await figuresFor(deps())
    expect(calls).toEqual([24])
    expect(got).toEqual([
      figure('2026-10', 2412),
      figure('2026-11', 2410),
      figure('2026-12', 2415),
    ])
    expect((await repository.all('cost_of_living_1951')).at(-1)).toEqual(
      figure('2026-12', 2415),
    )
    expect(capture.lines.at(-1)).toMatchObject({
      level: 'info',
      event: 'rent_increase.index_fetched',
      latestMonth: '2026-12-01',
    })
  })

  test('A new month is not read before the 14th', async () => {
    await repository.upsert('cost_of_living_1951', [figure('2026-11', 2409)])
    on(1, 13)
    await figuresFor(deps())
    expect(calls).toEqual([])
  })

  test('A late publication is not asked for again within the hour', async () => {
    await repository.upsert('cost_of_living_1951', [figure('2026-11', 2409)])
    answer = [figure('2026-11', 2409)]
    on(1, 14)
    const first = await figuresFor(deps())
    clock = new Date(clock.getTime() + 30 * 60_000)
    const second = await figuresFor(deps())
    expect(calls).toEqual([24])
    expect(first.at(-1)?.month).toBe('2026-11-01')
    expect(second.at(-1)?.month).toBe('2026-11-01')
    // An hour later it asks again.
    clock = new Date(clock.getTime() + 31 * 60_000)
    await figuresFor(deps())
    expect(calls).toEqual([24, 24])
  })

  test('A failure keeps the figures', async () => {
    await repository.upsert('cost_of_living_1951', [figure('2026-11', 2409)])
    answer = new IndexError('unavailable', 'down')
    on(1, 14)
    expect(await figuresFor(deps())).toEqual([figure('2026-11', 2409)])
    expect(capture.lines.at(-1)).toMatchObject({
      level: 'warn',
      event: 'rent_increase.index_fetch_failed',
      failure: 'unavailable',
    })
  })

  test('An answer of an unexpected shape', async () => {
    answer = new IndexError('invalid', 'no months')
    expect(await figuresFor(deps())).toEqual([])
    expect(await repository.all('cost_of_living_1951')).toEqual([])
    expect(capture.lines.at(-1)).toMatchObject({
      level: 'error',
      event: 'rent_increase.index_response_invalid',
    })
  })

  test('The table is no longer found', async () => {
    await repository.upsert('cost_of_living_1951', [figure('2026-11', 2409)])
    on(1, 14)
    const source = createStatfinSource({
      fetch: () => Promise.resolve(new Response('', { status: 404 })),
    })
    expect(await figuresFor({ ...deps(), source })).toEqual([
      figure('2026-11', 2409),
    ])
    expect(capture.lines.at(-1)).toMatchObject({
      level: 'error',
      event: 'rent_increase.index_response_invalid',
    })
  })

  test("Figures that can't be kept are still used", async () => {
    await repository.upsert('cost_of_living_1951', [figure('2026-11', 2409)])
    answer = [figure('2026-11', 2410), figure('2026-12', 2415)]
    on(1, 14)
    const failing: FiguresDeps = {
      ...deps(),
      figures: {
        all: (series) => repository.all(series),
        upsert: () => Promise.reject(new Error('D1 is down')),
      },
    }
    expect(await figuresFor(failing)).toEqual(answer)
    expect(await repository.all('cost_of_living_1951')).toEqual([
      figure('2026-11', 2409),
    ])
    expect(capture.lines).toHaveLength(1)
    expect(capture.lines[0]).toMatchObject({
      level: 'error',
      event: 'rent_increase.index_save_failed',
    })
  })

  test('A source that keeps nothing is read every time and writes nothing', async () => {
    answer = [figure('2026-11', 2409)]
    await figuresFor(deps(false))
    await figuresFor(deps(false))
    expect(calls).toEqual([undefined, undefined])
    expect(await repository.all('cost_of_living_1951')).toEqual([])
    expect(capture.lines).toEqual([])
  })

  test('A source that keeps nothing and fails gives no figures', async () => {
    answer = new IndexError('unavailable', 'told to fail')
    expect(await figuresFor(deps(false))).toEqual([])
    expect(capture.lines.at(-1)).toMatchObject({
      event: 'rent_increase.index_fetch_failed',
    })
  })
})
