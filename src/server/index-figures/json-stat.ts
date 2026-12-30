// Statistics Finland's PxWeb answers in JSON-stat 2 (openspec: rent-increases,
// "Cost-of-living index figures"). Pure: the adapter fetches, this reads.
import { z } from 'zod'
import { IndexError, type IndexFigure } from './index-figures'

const MONTH_CODE = /^(\d{4})M(0[1-9]|1[0-2])$/

const answerSchema = z.object({
  id: z.array(z.string()),
  size: z.array(z.number()),
  role: z.object({ time: z.array(z.string()).min(1) }),
  dimension: z.record(
    z.string(),
    z.object({
      category: z.object({ index: z.record(z.string(), z.number()) }),
    }),
  ),
  value: z.array(z.number().nullable()),
})

/**
 * The monthly figures of a one-measure answer (a month dimension and a
 * dimension of one value), oldest month first. A month without a figure
 * (`null`: the early months of 1951) is left out. An answer without months,
 * with a month code that isn't `2026M11`, or with a figure that isn't a whole
 * number is `invalid`.
 */
export function readJsonStat(answer: unknown): IndexFigure[] {
  const parsed = answerSchema.safeParse(answer)
  if (!parsed.success) {
    throw new IndexError('invalid', 'The index answer has an unexpected shape')
  }
  const { id, size, role, dimension, value } = parsed.data
  const timeId = role.time.at(0)
  const months = Object.entries(dimension).find(
    ([code]) => code === timeId,
  )?.[1].category.index
  if (
    months === undefined ||
    Object.keys(months).length === 0 ||
    // The figures are ordered by dimension, so the time dimension must be
    // the only one with more than one value for position to be the index.
    id.some((code, i) => code !== timeId && size[i] !== 1)
  ) {
    throw new IndexError('invalid', 'The index answer has no months')
  }
  const figures: IndexFigure[] = []
  for (const [code, position] of Object.entries(months)) {
    const match = MONTH_CODE.exec(code)
    const figure = value.at(position)
    if (match === null || figure === undefined) {
      throw new IndexError('invalid', 'The index answer has an unknown month')
    }
    if (figure === null) {
      continue
    }
    if (!Number.isInteger(figure) || figure < 1) {
      throw new IndexError(
        'invalid',
        'The index answer has a figure that is not a whole number',
      )
    }
    const [, year, month] = match
    figures.push({ month: `${year}-${month}-01`, figure })
  }
  if (figures.length === 0) {
    throw new IndexError('invalid', 'The index answer has no figures')
  }
  return figures.sort((a, b) => a.month.localeCompare(b.month))
}
