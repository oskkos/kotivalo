import { describe, expect, test } from 'vitest'
import { MAX_ANSWER_LENGTH, MAX_QUOTES } from '../answer'
import text from '../guidance/text.json'
import { READY_QUESTION_IDS, READY_QUOTES } from './ready'
import { readyEn } from './ready.en'
import { readyFi } from './ready.fi'
import { readySv } from './ready.sv'

const sentenceOf = (id: string): string | undefined => {
  const [section = '', number = ''] = id.split('.')
  const sections = text.sections as Partial<
    Record<string, { sentences: string[] }>
  >
  return sections[section]?.sentences[Number(number) - 1]
}

describe('Ready tax questions', () => {
  test('there are 12 questions', () => {
    expect(READY_QUESTION_IDS).toHaveLength(12)
  })

  test('Every ready quote is in the guidance', () => {
    for (const id of READY_QUESTION_IDS) {
      const quotes = READY_QUOTES[id]
      expect(quotes.length).toBeGreaterThan(0)
      expect(quotes.length).toBeLessThanOrEqual(MAX_QUOTES)
      for (const quote of quotes) {
        // The sentence is the one the guidance has under that number.
        expect(sentenceOf(quote.id)).toBe(quote.text)
      }
    }
  })

  test.each([
    ['Finnish', readyFi],
    ['Swedish', readySv],
    ['English', readyEn],
  ])('%s has a question and an answer for every id', (_language, texts) => {
    expect(Object.keys(texts).sort()).toEqual([...READY_QUESTION_IDS].sort())
    for (const id of READY_QUESTION_IDS) {
      const { question, answer } = texts[id]
      expect(question.trim().length).toBeGreaterThan(10)
      expect(answer.trim().length).toBeGreaterThan(20)
      expect(answer.length).toBeLessThanOrEqual(MAX_ANSWER_LENGTH)
    }
  })

  test('the languages say different things', () => {
    for (const id of READY_QUESTION_IDS) {
      const answers = [
        readyFi[id].answer,
        readySv[id].answer,
        readyEn[id].answer,
      ]
      expect(new Set(answers).size).toBe(3)
    }
  })

  test('the answer on a washing machine says what the owner asked for', () => {
    expect(readyFi.appliance.answer).toContain('1 200 euroa')
    expect(readyFi.appliance.answer).toContain('25 prosenttia')
  })
})
