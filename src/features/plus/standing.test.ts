import { describe, expect, test } from 'vitest'
import { canRecordIn, planStanding } from './standing'
import { standingCases, type StandingCase } from './standing.cases'

/** What `planStanding()` answers for a case, in the shape of its expectation. */
function answer(c: StandingCase) {
  const standing = planStanding({ hasPlus: c.hasPlus, flats: c.flats })
  return {
    standings: Object.fromEntries(standing.flats),
    mustChoose: standing.mustChoose,
    counted: standing.counted,
  }
}

/** The cases of one requirement, each titled by its scenario. */
const scenarios = (requirement: string) =>
  standingCases
    .filter((c) => c.scenario?.requirement === requirement)
    .map((c) => ({ title: c.scenario?.name ?? c.name, c }))

describe('The plan standing', () => {
  test.each(
    standingCases
      .filter((c) => c.scenario === undefined)
      .map((c) => ({ title: c.name, c })),
  )('$title', ({ c }) => {
    expect(answer(c)).toEqual(c.expected)
  })

  test('the limit is one flat', () => {
    expect(planStanding({ hasPlus: false, flats: [] }).limit).toBe(1)
  })

  test('only plus, covered and active flats can be recorded on', () => {
    expect(
      (
        [
          'plus',
          'covered',
          'active',
          'readOnly',
          'archivedReadOnly',
          'member',
        ] as const
      ).map(canRecordIn),
    ).toEqual([true, true, true, false, false, false])
  })
})

describe.each([
  'Flats covered by Plus',
  "The free tier's flat limit",
  "Flats over the free tier's limit",
  'What a read-only flat allows',
])('%s', (requirement) => {
  test.each(scenarios(requirement))('$title', ({ c }) => {
    expect(answer(c)).toEqual(c.expected)
  })
})
