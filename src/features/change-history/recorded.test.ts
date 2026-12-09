import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { findLogCalls } from '../../../scripts/docs/logs.ts'
import { CHANGE_KINDS, NOT_FLAT_CAPABILITIES, NOT_RECORDED } from './kinds'

// Every `info` event of the features, found in the source the way the log
// events page finds them, and where each is logged.
const FEATURES = join(import.meta.dirname, '..')
const files = readdirSync(FEATURES, { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.tsx?$/.test(name))
  .map((name) => {
    const path = `src/features/${name.split('\\').join('/')}`
    return { path, text: readFileSync(join(FEATURES, name), 'utf8') }
  })
const info = findLogCalls(files).filter(
  (call) => call.level === 'info' && call.source === 'server',
)
const events = new Set(info.map((call) => call.event))
const recorded = new Set(
  info.filter((call) => call.recorded).map((call) => call.event),
)
const plain = new Set(
  info.filter((call) => !call.recorded).map((call) => call.event),
)
const notFlat = (event: string) =>
  NOT_FLAT_CAPABILITIES.some((name) => event.startsWith(`${name}.`))

describe("Recording a flat's changes", () => {
  test('Every flat change is recorded', () => {
    const unlisted = [...events].filter(
      (event) =>
        !(event in CHANGE_KINDS) && !(event in NOT_RECORDED) && !notFlat(event),
    )
    expect(
      unlisted,
      'an info event that is neither recorded nor listed in NOT_RECORDED',
    ).toEqual([])
  })

  test('a recorded kind is logged through recordChange and never with a plain log.info', () => {
    const missing = Object.keys(CHANGE_KINDS).filter(
      (kind) => !recorded.has(kind),
    )
    const doubled = Object.keys(CHANGE_KINDS).filter((kind) => plain.has(kind))
    expect({ missing, doubled }).toEqual({ missing: [], doubled: [] })
  })

  test('an event that is not recorded is not logged through recordChange', () => {
    const wrong = [...recorded].filter(
      (event) => event in NOT_RECORDED || notFlat(event),
    )
    expect(wrong).toEqual([])
  })

  test('every not-recorded event is still logged somewhere', () => {
    const stale = Object.keys(NOT_RECORDED).filter(
      (event) => !events.has(event),
    )
    expect(stale).toEqual([])
  })

  test('every capability listed as not a flat change still logs an event', () => {
    const stale = NOT_FLAT_CAPABILITIES.filter(
      (name) => ![...events].some((event) => event.startsWith(`${name}.`)),
    )
    expect(stale).toEqual([])
  })
})
