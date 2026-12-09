import { describe, expect, test } from 'vitest'
import {
  CHANGE_KINDS,
  NOT_FLAT_CAPABILITIES,
  NOT_RECORDED,
  isChangeKind,
} from './kinds'

describe("Recording a flat's changes", () => {
  test('every kind names the capability and what happened', () => {
    for (const kind of Object.keys(CHANGE_KINDS)) {
      expect(kind).toMatch(/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/)
    }
  })

  test('every kind has a subject and a page, and a record as subject has a page of its own', () => {
    for (const [kind, info] of Object.entries(CHANGE_KINDS)) {
      expect({ kind, hasSubject: 'subject' in info }).toEqual({
        kind,
        hasSubject: true,
      })
      expect({ kind, hasPage: 'page' in info }).toEqual({
        kind,
        hasPage: true,
      })
    }
    // The kinds without a record link to the flat's own pages or nowhere,
    // and a record's page is never none.
    const pagesOf = (withRecord: boolean) =>
      Object.values(CHANGE_KINDS)
        .filter((info) => (info.subject !== null) === withRecord)
        .map((info) => info.page)
    expect(new Set(pagesOf(false))).toEqual(
      new Set(['amounts', 'ownership', 'none']),
    )
    expect(pagesOf(true)).not.toContain('none')
  })

  test('no event is both recorded and not recorded', () => {
    for (const event of Object.keys(NOT_RECORDED)) {
      expect(isChangeKind(event)).toBe(false)
      expect(
        NOT_FLAT_CAPABILITIES.some((name) => event.startsWith(`${name}.`)),
      ).toBe(false)
    }
    for (const kind of Object.keys(CHANGE_KINDS)) {
      expect(
        NOT_FLAT_CAPABILITIES.some((name) => kind.startsWith(`${name}.`)),
      ).toBe(false)
    }
  })

  test('recognises a kind', () => {
    expect(isChangeKind('transaction.created')).toBe(true)
    expect(isChangeKind('property.archived')).toBe(false)
    expect(isChangeKind('toString')).toBe(false)
  })
})
