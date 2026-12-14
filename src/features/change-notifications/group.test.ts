import { describe, expect, test } from 'vitest'
import { changeGroup } from './group'
import { CHANGE_GROUP_READ } from './limits'

const at = (time: string) => new Date(`2027-01-06T${time}Z`)

/** The group of the newest of `times`, given oldest first as in a session. */
const groupOf = (...times: string[]) => {
  const dates = times.map(at).reverse()
  return changeGroup(dates, dates[0])
}

describe("Grouping a person's changes into one notification", () => {
  test('Three changes in a row', () => {
    expect(groupOf('10:00:00')).toEqual({ alert: true, count: 1 })
    expect(groupOf('10:00:00', '10:04:00')).toEqual({ alert: false, count: 2 })
    expect(groupOf('10:00:00', '10:04:00', '10:09:00')).toEqual({
      alert: false,
      count: 3,
    })
  })

  test('A pause of more than 10 minutes alerts again', () => {
    expect(groupOf('10:00:00', '10:10:01')).toEqual({ alert: true, count: 1 })
  })

  test('A long session alerts once', () => {
    const session = ['00', '05', '10', '15', '20', '25', '30'].map(
      (minute) => `10:${minute}:00`,
    )
    expect(groupOf(session[0]).alert).toBe(true)
    for (let n = 2; n <= session.length; n += 1) {
      expect(groupOf(...session.slice(0, n)).alert).toBe(false)
    }
    expect(groupOf(...session)).toEqual({ alert: false, count: 7 })
  })

  test('a gap of exactly 10 minutes still groups', () => {
    expect(groupOf('10:00:00', '10:10:00')).toEqual({ alert: false, count: 2 })
  })

  test('the count stops at the changes read', () => {
    const now = at('12:00:00')
    const times = Array.from(
      { length: CHANGE_GROUP_READ + 20 },
      (_, n) => new Date(now.getTime() - n * 60_000),
    )
    expect(changeGroup(times, now)).toEqual({
      alert: false,
      count: CHANGE_GROUP_READ,
    })
  })

  test("this change counts even when its row isn't read", () => {
    expect(changeGroup([], at('10:00:00'))).toEqual({ alert: true, count: 1 })
  })
})
