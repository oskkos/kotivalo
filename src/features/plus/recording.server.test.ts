// The one path for a recording write: refused before the write, a miss
// explained by the recording check first and then the feature's reason, and
// the feature's result passed through when the write applied.
import { describe, expect, test, vi } from 'vitest'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { missed, recordOnFlat } from './recording.server'

type Access =
  | { role: 'owner' | 'member'; recording: boolean; canRecord: boolean }
  | undefined

const owner: Access = { role: 'owner', recording: false, canRecord: true }
const readOnlyOwner: Access = {
  role: 'owner',
  recording: false,
  canRecord: false,
}

/** Deps whose recording access is each of `answers` in turn. */
function deps(...answers: Access[]) {
  const recordingAccess = vi.fn<() => Promise<Access>>()
  for (const answer of answers) {
    recordingAccess.mockResolvedValueOnce(answer)
  }
  return {
    userId: 'user-1',
    sharing: { recordingAccess },
    log: createCaptureLogger().log,
  }
}

const changed = { ok: false, reason: 'amount_changed' } as const

describe('recordOnFlat', () => {
  test('refuses before the write without access, and never writes', async () => {
    const write = vi.fn(() => Promise.resolve({ ok: true as const }))
    expect(await recordOnFlat(deps(undefined), 'flat-1', write)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    expect(write).not.toHaveBeenCalled()
  })

  test('refuses a member without recording rights', async () => {
    const write = vi.fn(() => Promise.resolve({ ok: true as const }))
    const member: Access = { role: 'member', recording: false, canRecord: true }
    expect(await recordOnFlat(deps(member), 'flat-1', write)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(write).not.toHaveBeenCalled()
  })

  test('refuses on a read-only flat', async () => {
    const write = vi.fn(() => Promise.resolve({ ok: true as const }))
    expect(await recordOnFlat(deps(readOnlyOwner), 'flat-1', write)).toEqual({
      ok: false,
      reason: 'flat_read_only',
    })
    expect(write).not.toHaveBeenCalled()
  })

  test("passes the write's result through", async () => {
    const result = await recordOnFlat(deps(owner), 'flat-1', () =>
      Promise.resolve({ ok: true as const, id: 'x' }),
    )
    expect(result).toEqual({ ok: true, id: 'x' })
  })

  test("passes the feature's own refusal through without checking again", async () => {
    const d = deps(owner)
    const result = await recordOnFlat(d, 'flat-1', () =>
      Promise.resolve({ ok: false as const, reason: 'amount_invalid' }),
    )
    expect(result).toEqual({ ok: false, reason: 'amount_invalid' })
    expect(d.sharing.recordingAccess).toHaveBeenCalledTimes(1)
  })

  test('explains a miss with the plan lost meanwhile before the feature reason', async () => {
    const why = vi.fn(() => changed)
    const result = await recordOnFlat(
      deps(owner, readOnlyOwner),
      'flat-1',
      () => Promise.resolve(missed(why)),
    )
    expect(result).toEqual({ ok: false, reason: 'flat_read_only' })
    expect(why).not.toHaveBeenCalled()
  })

  test("explains a miss with the feature's reason while access holds", async () => {
    expect(
      await recordOnFlat(deps(owner, owner), 'flat-1', () =>
        Promise.resolve(missed(changed)),
      ),
    ).toEqual(changed)
    expect(
      await recordOnFlat(deps(owner, owner), 'flat-1', () =>
        Promise.resolve(missed(() => Promise.resolve(changed))),
      ),
    ).toEqual(changed)
  })
})
