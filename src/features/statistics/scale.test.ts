import { describe, expect, test } from 'vitest'
import { euroScale } from './scale'

describe('The euro axis of a chart', () => {
  test('all positive: from zero up in round steps', () => {
    // The highest value is 630 €: steps of 200 €.
    expect(euroScale([63000, 41000, 12000])).toEqual({
      ticks: [0, 20000, 40000, 60000, 80000],
      min: 0,
      max: 80000,
    })
  })

  test('all negative: zero is the top of the axis', () => {
    const scale = euroScale([-211000, -50000])
    expect(scale.max).toBe(0)
    expect(scale.ticks).toContain(0)
    expect(scale.ticks.at(-1)).toBe(0)
    expect(scale.min).toBeLessThanOrEqual(-211000)
    // 2 110 € over four steps: 1 000 € is the first round step that fits.
    expect(scale.ticks).toEqual([-300000, -200000, -100000, 0])
  })

  test('mixed: zero is between the ends', () => {
    const scale = euroScale([89000, -211000])
    expect(scale.ticks).toContain(0)
    expect(scale.min).toBeLessThanOrEqual(-211000)
    expect(scale.max).toBeGreaterThanOrEqual(89000)
    // Evenly spaced.
    const steps = scale.ticks.slice(1).map((tick, i) => tick - scale.ticks[i])
    expect(new Set(steps).size).toBe(1)
  })

  test('all zero: a 0–100 € axis with zero marked', () => {
    expect(euroScale([0, 0, 0])).toEqual({
      ticks: [0, 5000, 10000],
      min: 0,
      max: 10000,
    })
    expect(euroScale([]).ticks).toContain(0)
  })

  test('ticks are whole euros, however small the values', () => {
    const scale = euroScale([150, 320])
    expect(scale.ticks.every((tick) => tick % 100 === 0)).toBe(true)
    expect(scale.max).toBeGreaterThanOrEqual(320)
  })

  test('the axis covers a value exactly on a tick', () => {
    expect(euroScale([80000]).max).toBeGreaterThanOrEqual(80000)
  })
})
