import { describe, expect, test } from 'vitest'
import { handOver, takeHandedOver } from './handoff'

const photo = (name: string) => new File([new Uint8Array(10)], name)

describe('A file handed to the new document page', () => {
  test('The link brings the file along, once', () => {
    const file = photo('vastikelasku.jpg')
    handOver('flat', file)

    expect(takeHandedOver('flat')).toBe(file)
    expect(takeHandedOver('flat')).toBeUndefined()
  })

  test('a file is for the flat it was handed for', () => {
    handOver('flat', photo('a.jpg'))

    expect(takeHandedOver('other')).toBeUndefined()
    expect(takeHandedOver('flat')?.name).toBe('a.jpg')
  })

  test('a later file replaces an earlier one', () => {
    handOver('flat', photo('eka.jpg'))
    handOver('flat', photo('toka.jpg'))

    expect(takeHandedOver('flat')?.name).toBe('toka.jpg')
  })

  test('nothing was handed over after a reload', () => {
    expect(takeHandedOver('flat')).toBeUndefined()
  })
})
