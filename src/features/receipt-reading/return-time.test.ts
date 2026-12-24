import { describe, expect, test } from 'vitest'
import { returnTime } from './return-time'

// Finland is two hours ahead of UTC in January.
const finland = (day: number, hour: number, minute = 0) =>
  new Date(Date.UTC(2027, 0, day, hour - 2, minute))

describe('When a receipt can’t be read', () => {
  test('The time readings come back is told as today or tomorrow', () => {
    const backAt = finland(5, 8)

    expect(returnTime(backAt, finland(4, 15))).toEqual({
      day: 'tomorrow',
      time: '8.00',
    })
    expect(returnTime(backAt, finland(5, 7))).toEqual({
      day: 'today',
      time: '8.00',
    })
  })

  test('the day is the day in Finland, not in UTC', () => {
    // 23:30 in Finland on the 4th is 21:30 UTC on the 4th; 00:30 on the 5th
    // in Finland is still the 4th in UTC.
    expect(returnTime(finland(5, 0, 30), finland(4, 23, 45))).toEqual({
      day: 'tomorrow',
      time: '0.30',
    })
  })

  test('minutes keep their two digits', () => {
    expect(returnTime(finland(4, 17, 5), finland(4, 9)).time).toBe('17.05')
  })

  test('summer time is Finnish time too', () => {
    const backAt = new Date(Date.UTC(2027, 6, 5, 5, 0))

    expect(returnTime(backAt, new Date(Date.UTC(2027, 6, 4, 20, 0)))).toEqual({
      day: 'tomorrow',
      time: '8.00',
    })
  })
})
