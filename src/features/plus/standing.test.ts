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

/** The case of a scenario, by its name. */
function scenario(name: string): StandingCase {
  const found = standingCases.find((c) => c.scenario?.name === name)
  if (found === undefined) {
    throw new Error(`No case for ${name}`)
  }
  return found
}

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

describe("The free tier's flat limit", () => {
  test('Plus has no flat limit', () => {
    const c = scenario('Plus has no flat limit')
    expect(answer(c)).toEqual(c.expected)
  })

  test("A covered flat doesn't count", () => {
    const c = scenario("A covered flat doesn't count")
    expect(answer(c)).toEqual(c.expected)
  })

  test("A 0 % share doesn't count", () => {
    const c = scenario("A 0 % share doesn't count")
    expect(answer(c)).toEqual(c.expected)
  })

  test("An archived flat doesn't count", () => {
    const c = scenario("An archived flat doesn't count")
    expect(answer(c)).toEqual(c.expected)
  })
})

describe('What a read-only flat allows', () => {
  test('An archived flat stays open with Plus', () => {
    const c = scenario('An archived flat stays open with Plus')
    expect(answer(c)).toEqual(c.expected)
  })

  test('An archived flat is read-only on the free tier', () => {
    const c = scenario('An archived flat is read-only on the free tier')
    expect(answer(c)).toEqual(c.expected)
  })
})

describe('Flats covered by Plus', () => {
  test("A co-owner's Plus covers the flat", () => {
    const c = scenario("A co-owner's Plus covers the flat")
    expect(answer(c)).toEqual(c.expected)
  })
})

describe("Flats over the free tier's limit", () => {
  test('At the limit no choice is needed', () => {
    const c = scenario('At the limit no choice is needed')
    expect(answer(c)).toEqual(c.expected)
  })

  test('A share in a second flat keeps the first one active', () => {
    const c = scenario('A share in a second flat keeps the first one active')
    expect(answer(c)).toEqual(c.expected)
  })

  test("A co-owner's Plus ending makes the flat read-only", () => {
    const c = scenario("A co-owner's Plus ending makes the flat read-only")
    expect(answer(c)).toEqual(c.expected)
  })

  test('Plus ends with three flats', () => {
    const c = scenario('Plus ends with three flats')
    expect(answer(c)).toEqual(c.expected)
  })

  test('Two flats kept active ask for a choice', () => {
    const c = scenario('Two flats kept active ask for a choice')
    expect(answer(c)).toEqual(c.expected)
  })
})
