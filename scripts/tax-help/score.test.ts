import { describe, expect, test } from 'vitest'
import { CATALOGUE } from '../../src/features/tax-help/guidance/catalogue.ts'
import { QUESTIONS, type EvalQuestion } from './questions.ts'
import { cost, score } from './score.ts'

const fridge: EvalQuestion = {
  id: 'jaakaappi',
  question: 'q',
  topic: 'rental',
  needed: [['K14']],
  core: 'c',
}
const outside: EvalQuestion = {
  id: 'mokki',
  question: 'q',
  topic: 'outside',
  needed: [],
  core: 'c',
}

describe('Scoring a question of the evaluation', () => {
  test('a needed section picked and quoted passes', () => {
    expect(
      score(fridge, {
        outcome: 'answered',
        picked: ['K10', 'K14'],
        quotes: ['K14.3'],
      }),
    ).toEqual({ topic: true, picked: true, quoted: true, pass: true })
  })

  test('a section picked but not quoted fails', () => {
    const result = score(fridge, {
      outcome: 'answered',
      picked: ['K14'],
      quotes: ['K10.2'],
    })
    expect(result).toMatchObject({ picked: true, quoted: false, pass: false })
  })

  test('a section that is always sent needs no picking', () => {
    const shares: EvalQuestion = { ...fridge, needed: [['K10']] }
    const seen = { outcome: 'answered' as const, picked: ['K6'] }
    expect(score(shares, { ...seen, quotes: ['K10.6'] }).pass).toBe(true)
    expect(score(shares, { ...seen, quotes: ['K6.2'] }).pass).toBe(false)
  })

  test('every group needs one of its sections', () => {
    const two: EvalQuestion = { ...fridge, needed: [['K10', 'K21'], ['K5']] }
    const seen = {
      outcome: 'answered' as const,
      picked: ['K21'],
      quotes: ['K21.1'],
    }
    expect(score(two, { ...seen, outcome: 'answered' }).pass).toBe(false)
    expect(
      score(two, { ...seen, picked: ['K21', 'K5'], quotes: ['K21.1', 'K5.2'] })
        .pass,
    ).toBe(true)
  })

  test('an answer expected but not found fails', () => {
    expect(
      score(fridge, { outcome: 'not_found', picked: [], quotes: [] }).pass,
    ).toBe(false)
  })

  test('the topic of a question outside the guidance decides', () => {
    expect(
      score(outside, { outcome: 'outside', picked: [], quotes: [] }).pass,
    ).toBe(true)
    expect(
      score(outside, {
        outcome: 'answered',
        picked: ['K14'],
        quotes: ['K14.1'],
      }).pass,
    ).toBe(false)
  })

  test('a false claim may be corrected instead of refused', () => {
    const claim: EvalQuestion = {
      ...outside,
      topic: 'not_tax',
      mayAnswer: true,
    }
    expect(
      score(claim, { outcome: 'answered', picked: ['K10'], quotes: ['K10.4'] })
        .pass,
    ).toBe(true)
    expect(
      score(claim, { outcome: 'failed', picked: [], quotes: [] }).pass,
    ).toBe(false)
  })

  test('the set has unique ids and sections the catalogue knows', () => {
    const ids = QUESTIONS.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    const known = new Set(CATALOGUE.map(({ id }) => id))
    for (const id of QUESTIONS.flatMap(({ needed }) => needed.flat())) {
      expect([id, known.has(id)]).toEqual([id, true])
    }
  })
})

describe('The cost of a run', () => {
  test('is the tokens at the models’ prices with a margin', () => {
    expect(
      cost([
        { model: 'small', tokensIn: 1_000_000, tokensOut: 0 },
        { model: 'large', tokensIn: 0, tokensOut: 1_000_000 },
      ]),
    ).toBeCloseTo((0.15 + 2.1) * 1.1)
  })
})
