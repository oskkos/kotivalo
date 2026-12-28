import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import {
  getProperty,
  updateProperty,
} from '#/features/properties/properties.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { EmailError, type SendEmail } from '#/server/email/email'
import { createDb } from '#/server/platform/db.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { consumeLimit } from '#/server/platform/limits.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import {
  capturedEmails,
  createCaptureSender,
} from '#/server/platform/mailer.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { emailSchema } from '#/features/authentication/schemas'
import { sharingRepository } from './sharing.repository.server'
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  getSharing,
  inviteToProperty,
  leaveProperty,
  listMyInvitations,
  removeAccess,
  setMemberRecording,
  type SharingDeps,
} from './sharing.server'

const db = createDb(env.DB)
const sharing = sharingRepository(db)
const now = new Date(Date.UTC(2026, 10, 20, 12, 0, 0))
let logLines: LogLine[] = []

const USERS = {
  anna: { id: 'anna', email: 'anna@example.com', name: 'Annika' },
  jussi: { id: 'jussi', email: 'jussi@example.com', name: 'Jussi' },
  toinen: { id: 'toinen', email: 'toinen@example.com', name: 'Toinen' },
} as const

function deps(
  who: keyof typeof USERS,
  overrides: Partial<SharingDeps> = {},
): SharingDeps {
  const capture = createCaptureLogger()
  logLines = capture.lines
  return {
    user: USERS[who],
    sharing,
    properties: propertyRepository(db),
    sendEmail: createCaptureSender({ log: false }),
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
    consumeLimit: (key, rule) => consumeLimit(db, key, rule, now),
    locale: 'fi',
    appUrl: 'https://kotivalo.example',
    ...overrides,
  }
}

async function addFlat(street = 'Kuusikuja 3 B 12'): Promise<string> {
  const { id } = await propertyRepository(db).create(
    'anna',
    {
      streetAddress: street,
      postcode: '33100',
      city: 'Tampere',
      roomCount: 2,
      floorArea: 485,
    },
    now,
    '2022-06-12',
  )
  return id
}

async function invite(who: keyof typeof USERS, flat: string, email: string) {
  return inviteToProperty(deps(who), flat, emailSchema.parse(email))
}

/** Makes Jussi a member of the flat. */
async function shareWithJussi(flat: string) {
  const result = await invite('anna', flat, 'jussi@example.com')
  if (!result.ok) {
    throw new Error(result.reason)
  }
  await sharing.accept('jussi', 'jussi@example.com', result.id, now)
}

const emailsTo = (to: string) => capturedEmails.all().filter((e) => e.to === to)

let flat = ''

beforeEach(async () => {
  capturedEmails.clear()
  await emptyTables(
    'rate_limit',
    'property_invitations',
    'property_access',
    'properties',
    'user',
  )
  for (const user of Object.values(USERS)) {
    await addTestUser(user.id)
    await grantPlus(user.id)
    await env.DB.prepare('UPDATE user SET name = ? WHERE id = ?')
      .bind(user.name, user.id)
      .run()
  }
  flat = await addFlat()
})

describe('Inviting a user to a flat', () => {
  test('Inviting an address sends an invitation', async () => {
    const result = await invite('anna', flat, 'Jussi@Example.com')

    expect(result.ok).toBe(true)
    const email = emailsTo('jussi@example.com').at(0)
    expect(email?.subject).toBe('Sinulle on jaettu asunto Kotivalossa')
    expect(email?.text).toContain('Annika (anna@example.com)')
    expect(email?.text).toContain('https://kotivalo.example')
    const view = await getSharing(deps('anna'), flat)
    expect(view.ok && view.invitations).toEqual([
      expect.objectContaining({ email: 'jussi@example.com' }),
    ])
  })

  test("The invitation email is in the recipient's language", async () => {
    await env.DB.prepare(
      "UPDATE user SET locale = 'sv' WHERE id = 'jussi'",
    ).run()
    await invite('anna', flat, 'jussi@example.com')

    expect(emailsTo('jussi@example.com')[0]?.subject).toBe(
      'En bostad har delats med dig i Kotivalo',
    )
  })

  test("an address without an account gets the inviter's language", async () => {
    await inviteToProperty(
      deps('anna', { locale: 'en' }),
      flat,
      'uusi@example.com',
    )

    expect(emailsTo('uusi@example.com')[0]?.subject).toBe(
      'A flat has been shared with you in Kotivalo',
    )
  })

  test('A user who already has access is not invited again', async () => {
    await shareWithJussi(flat)
    capturedEmails.clear()

    for (const address of ['anna@example.com', 'jussi@example.com']) {
      expect(await invite('anna', flat, address)).toEqual({
        ok: false,
        reason: 'invitation_already_member',
      })
    }
    expect(capturedEmails.all()).toEqual([])
  })

  test('An address with a pending invitation is not invited twice', async () => {
    await invite('anna', flat, 'jussi@example.com')

    expect(await invite('anna', flat, 'jussi@example.com')).toEqual({
      ok: false,
      reason: 'invitation_already_pending',
    })
    expect(emailsTo('jussi@example.com')).toHaveLength(1)
  })

  test('a second invitation saved at the same moment is refused, not an error', async () => {
    await invite('anna', flat, 'jussi@example.com')
    // The other request passed its pending check before this one saved.
    const racing = deps('anna', {
      sharing: { ...sharing, isPending: () => Promise.resolve(false) },
    })

    expect(await inviteToProperty(racing, flat, 'jussi@example.com')).toEqual({
      ok: false,
      reason: 'invitation_already_pending',
    })
    expect(await sharing.countPending(flat, now)).toBe(1)
    expect(logLines).toEqual([])
  })

  test("A member can't invite", async () => {
    await shareWithJussi(flat)
    capturedEmails.clear()

    expect(await invite('jussi', flat, 'liisa@example.com')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(capturedEmails.all()).toEqual([])
  })

  test('a user without access is told the flat was not found', async () => {
    expect(await invite('toinen', flat, 'liisa@example.com')).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test('a failed send saves no invitation and says why', async () => {
    const failing: SendEmail = () =>
      Promise.reject(new EmailError('quota', 'Daily quota'))
    const result = await inviteToProperty(
      deps('anna', { sendEmail: failing }),
      flat,
      'jussi@example.com',
    )

    expect(result).toEqual({ ok: false, reason: 'invitation_email_quota' })
    expect(await sharing.countPending(flat, now)).toBe(0)
    expect(logLines).toEqual([
      expect.objectContaining({
        level: 'error',
        event: 'sharing.invitation_email_failed',
        failure: 'quota',
      }),
    ])
  })

  test('logs the invitation by its ids, without the address', async () => {
    const result = await invite('anna', flat, 'jussi@example.com')

    expect(logLines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'sharing.invitation_sent',
        propertyId: flat,
        invitationId: result.ok ? result.id : '',
      }),
    ])
    expect(JSON.stringify(logLines)).not.toContain('jussi@')
  })
})

describe('Limiting invitations', () => {
  test('The 11th pending invitation is refused', async () => {
    for (let i = 1; i <= 10; i++) {
      expect(
        (await invite('anna', flat, `kutsuttu${String(i)}@example.com`)).ok,
      ).toBe(true)
    }
    capturedEmails.clear()

    expect(await invite('anna', flat, 'yksitoista@example.com')).toEqual({
      ok: false,
      reason: 'invitation_limit_reached',
    })
    expect(capturedEmails.all()).toEqual([])
    expect(logLines).toEqual([
      expect.objectContaining({
        level: 'warn',
        event: 'sharing.invitation_limit_reached',
        limit: 'property',
      }),
    ])
  })

  test('The 21st invitation in a day is refused', async () => {
    const flats = [
      flat,
      await addFlat('Koivupolku 7 A 4'),
      await addFlat('Rantatie 15 C 21'),
    ]
    for (let i = 0; i < 20; i++) {
      const target = flats[Math.floor(i / 7)] ?? flat
      expect(
        (await invite('anna', target, `k${String(i)}@example.com`)).ok,
      ).toBe(true)
    }
    capturedEmails.clear()

    expect(await invite('anna', flats[2] ?? flat, 'k20@example.com')).toEqual({
      ok: false,
      reason: 'invitation_daily_limit_reached',
    })
    expect(capturedEmails.all()).toEqual([])
  })
})

describe('Cancelling a flat invitation', () => {
  test("A cancelled invitation can't be accepted", async () => {
    const id = await inviteJussi()
    await cancelInvitation(deps('anna'), id)

    expect(await acceptInvitation(deps('jussi'), id)).toEqual({
      ok: false,
      reason: 'invitation_not_found',
    })
    expect(await flatsOf('jussi')).toEqual([])
  })

  test('the owner cancels a pending invitation', async () => {
    const result = await invite('anna', flat, 'jussi@example.com')
    const id = result.ok ? result.id : ''

    expect(await cancelInvitation(deps('anna'), id)).toEqual({ ok: true })
    expect(await sharing.countPending(flat, now)).toBe(0)
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'sharing.invitation_cancelled',
        propertyId: flat,
        invitationId: id,
      }),
    ])
  })

  test('nobody else can cancel it', async () => {
    await shareWithJussi(flat)
    const result = await invite('anna', flat, 'liisa@example.com')
    const id = result.ok ? result.id : ''

    for (const who of ['jussi', 'toinen'] as const) {
      expect(await cancelInvitation(deps(who), id)).toEqual({
        ok: false,
        reason: 'invitation_not_found',
      })
    }
    expect(await sharing.countPending(flat, now)).toBe(1)
  })
})

describe('Listing who has access to a flat', () => {
  test('The Sharing page lists people and invitations', async () => {
    await shareWithJussi(flat)
    await invite('anna', flat, 'liisa@example.com')

    const view = await getSharing(deps('jussi'), flat)

    expect(view).toEqual({
      ok: true,
      property: { id: flat, streetAddress: 'Kuusikuja 3 B 12' },
      role: 'member',
      people: [
        expect.objectContaining({
          name: 'Annika',
          role: 'owner',
          isYou: false,
        }),
        expect.objectContaining({ name: 'Jussi', role: 'member', isYou: true }),
      ],
      invitations: [expect.objectContaining({ email: 'liisa@example.com' })],
    })
  })

  test("Another user can't open the Sharing page", async () => {
    expect(await getSharing(deps('toinen'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

/** Annika invites Jussi to the flat; returns the invitation's id. */
async function inviteJussi(): Promise<string> {
  const result = await invite('anna', flat, 'jussi@example.com')
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result.id
}

const flatsOf = (userId: string) => propertyRepository(db).listForUser(userId)

const propertyDeps = (userId: string) => ({
  userId,
  properties: propertyRepository(db),
  storage: createR2Storage(env.FILES),
  log: createCaptureLogger().log,
  changes: changeRepository(db),
  notify: ignoreChangeNotifications,
  now: () => now,
  collation: 'fi-FI',
})

describe('Accepting a flat invitation', () => {
  test('Accepting an invitation shows the flat in the list', async () => {
    const id = await inviteJussi()
    expect(await listMyInvitations(deps('jussi'))).toEqual([
      expect.objectContaining({
        id,
        streetAddress: 'Kuusikuja 3 B 12',
        city: 'Tampere',
        inviterName: 'Annika',
      }),
    ])

    expect(await acceptInvitation(deps('jussi'), id)).toEqual({
      ok: true,
      propertyId: flat,
    })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'sharing.invitation_accepted',
        propertyId: flat,
        invitationId: id,
      }),
    ])
    expect(await flatsOf('jussi')).toEqual([
      expect.objectContaining({ id: flat }),
    ])
    expect(await listMyInvitations(deps('jussi'))).toEqual([])
  })

  test('An invitation is only for the invited address', async () => {
    const id = await inviteJussi()

    expect(await listMyInvitations(deps('toinen'))).toEqual([])
    expect(await acceptInvitation(deps('toinen'), id)).toEqual({
      ok: false,
      reason: 'invitation_not_found',
    })
    expect(await flatsOf('toinen')).toEqual([])
  })

  test("An expired invitation can't be accepted", async () => {
    const id = await inviteJussi()
    const expired = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000 + 1000)

    expect(
      await acceptInvitation(deps('jussi', { now: () => expired }), id),
    ).toEqual({ ok: false, reason: 'invitation_not_found' })
    expect(await flatsOf('jussi')).toEqual([])
  })

  test('Accepting is refused at the flat limit', async () => {
    const id = await inviteJussi()
    for (let i = 0; i < 100; i++) {
      await propertyRepository(db).create(
        'jussi',
        {
          streetAddress: `Katu ${String(i)}`,
          postcode: '33100',
          city: 'Tampere',
          roomCount: 1,
          floorArea: 300,
        },
        now,
        '2022-06-12',
      )
    }

    expect(await acceptInvitation(deps('jussi'), id)).toEqual({
      ok: false,
      reason: 'property_limit_reached',
    })
    expect(await flatsOf('jussi')).toHaveLength(100)
    expect(await listMyInvitations(deps('jussi'))).toHaveLength(1)
  })
})

describe('Declining a flat invitation', () => {
  test('Declining removes the invitation', async () => {
    const id = await inviteJussi()

    expect(await declineInvitation(deps('jussi'), id)).toEqual({ ok: true })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'sharing.invitation_declined',
        invitationId: id,
      }),
    ])
    expect(await listMyInvitations(deps('jussi'))).toEqual([])
    expect(await flatsOf('jussi')).toEqual([])
    const view = await getSharing(deps('anna'), flat)
    expect(view.ok && view.invitations).toEqual([])
  })

  test('another address cannot decline it', async () => {
    const id = await inviteJussi()

    expect(await declineInvitation(deps('toinen'), id)).toEqual({
      ok: false,
      reason: 'invitation_not_found',
    })
    expect(await listMyInvitations(deps('jussi'))).toHaveLength(1)
  })
})

describe('Removing access to a flat', () => {
  test('The owner removes a member', async () => {
    await shareWithJussi(flat)

    expect(await removeAccess(deps('anna'), flat, 'jussi')).toEqual({
      ok: true,
    })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'sharing.access_removed',
        propertyId: flat,
        removedUserId: 'jussi',
      }),
    ])
    expect(await flatsOf('jussi')).toEqual([])
    expect(await getProperty(propertyDeps('jussi'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test("A member can't remove access", async () => {
    await shareWithJussi(flat)
    const id = await (async () => {
      const r = await invite('anna', flat, 'toinen@example.com')
      return r.ok ? r.id : ''
    })()
    await sharing.accept('toinen', 'toinen@example.com', id, now)

    for (const target of ['anna', 'toinen']) {
      expect(await removeAccess(deps('jussi'), flat, target)).toEqual({
        ok: false,
        reason: 'sharing_owner_only',
      })
    }
    expect(await flatsOf('anna')).toHaveLength(1)
    expect(await flatsOf('toinen')).toHaveLength(1)
  })

  test('removing a member who has already left succeeds', async () => {
    await shareWithJussi(flat)
    await leaveProperty(deps('jussi'), flat)

    expect(await removeAccess(deps('anna'), flat, 'jussi')).toEqual({
      ok: true,
    })
    expect(logLines).toEqual([])
  })

  test("The owner can't remove their own access", async () => {
    expect(await removeAccess(deps('anna'), flat, 'anna')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await flatsOf('anna')).toHaveLength(1)
  })

  test('a user without access is told the flat was not found', async () => {
    await shareWithJussi(flat)
    expect(await removeAccess(deps('toinen'), flat, 'jussi')).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe('Leaving a shared flat', () => {
  test('A member leaves a flat', async () => {
    await shareWithJussi(flat)

    expect(await leaveProperty(deps('jussi'), flat)).toEqual({ ok: true })
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'sharing.property_left',
        propertyId: flat,
      }),
    ])
    expect(await flatsOf('jussi')).toEqual([])
    const view = await getSharing(deps('anna'), flat)
    expect(view.ok && view.people.map((p) => p.userId)).toEqual(['anna'])
  })

  test("The owner can't leave", async () => {
    expect(await leaveProperty(deps('anna'), flat)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await flatsOf('anna')).toHaveLength(1)
  })
})

describe('Flats are shown only to users with access', () => {
  test('A pending invitation does not give access', async () => {
    await inviteJussi()

    expect(await getProperty(propertyDeps('jussi'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
    expect(await flatsOf('jussi')).toEqual([])
  })

  test('A member can edit a shared flat', async () => {
    await shareWithJussi(flat)

    const result = await updateProperty(propertyDeps('jussi'), flat, {
      streetAddress: 'Kuusikuja 3 B 12',
      postcode: '33100',
      city: 'Tampere',
      roomCount: 2,
      floorArea: 490,
    })

    expect(result.ok).toBe(true)
    expect(await flatsOf('anna')).toEqual([
      expect.objectContaining({ floorArea: 490 }),
    ])
  })
})

/** Whether Jussi has the right to record on the flat, from the table. */
const jussiRecords = async () =>
  (
    await env.DB.prepare(
      "SELECT recording_granted_at AS at FROM property_access WHERE property_id = ? AND user_id = 'jussi'",
    )
      .bind(flat)
      .first<{ at: number | null }>()
  )?.at != null

/** Toinen is a second owner of the flat, straight into the table. */
const toinenOwns = () =>
  env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'toinen', 'owner', 0)",
  )
    .bind(flat)
    .run()

describe('Granting recording rights to a member', () => {
  test('An owner grants recording rights', async () => {
    await shareWithJussi(flat)

    expect(await setMemberRecording(deps('anna'), flat, 'jussi', true)).toEqual(
      { ok: true },
    )

    expect(await jussiRecords()).toBe(true)
    expect(
      (await sharing.listPeople(flat)).find((p) => p.userId === 'jussi')
        ?.recording,
    ).toBe(true)
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'sharing.recording_granted',
        propertyId: flat,
        memberId: 'jussi',
      }),
    ])
  })

  test('An owner revokes recording rights', async () => {
    await shareWithJussi(flat)
    await setMemberRecording(deps('anna'), flat, 'jussi', true)

    expect(
      await setMemberRecording(deps('anna'), flat, 'jussi', false),
    ).toEqual({ ok: true })

    expect(await jussiRecords()).toBe(false)
    expect(logLines).toEqual([
      expect.objectContaining({
        event: 'sharing.recording_revoked',
        propertyId: flat,
        memberId: 'jussi',
      }),
    ])
  })

  test('Another owner revokes the right', async () => {
    await shareWithJussi(flat)
    await toinenOwns()
    await setMemberRecording(deps('anna'), flat, 'jussi', true)

    expect(
      await setMemberRecording(deps('toinen'), flat, 'jussi', false),
    ).toEqual({ ok: true })

    expect(await jussiRecords()).toBe(false)
  })

  test("A member can't grant recording rights", async () => {
    await shareWithJussi(flat)
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'toinen', 'member', 0)",
    )
      .bind(flat)
      .run()

    expect(
      await setMemberRecording(deps('jussi'), flat, 'toinen', true),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(
      await env.DB.prepare(
        "SELECT recording_granted_at AS at FROM property_access WHERE user_id = 'toinen'",
      ).first<{ at: number | null }>(),
    ).toEqual({ at: null })
  })

  test('Recording rights are only for members', async () => {
    await toinenOwns()

    expect(
      await setMemberRecording(deps('anna'), flat, 'toinen', true),
    ).toEqual({ ok: false, reason: 'recording_rights_member_only' })
    expect(
      await env.DB.prepare(
        "SELECT recording_granted_at AS at FROM property_access WHERE user_id = 'toinen'",
      ).first<{ at: number | null }>(),
    ).toEqual({ at: null })
  })

  test('Granting to a user without access is refused', async () => {
    expect(await setMemberRecording(deps('anna'), flat, 'jussi', true)).toEqual(
      { ok: false, reason: 'recording_rights_member_only' },
    )
  })

  test('Granting what is granted changes nothing and logs nothing', async () => {
    await shareWithJussi(flat)
    await setMemberRecording(deps('anna'), flat, 'jussi', true)

    expect(await setMemberRecording(deps('anna'), flat, 'jussi', true)).toEqual(
      { ok: true },
    )
    expect(logLines).toEqual([])
  })

  test('A member invited again starts without the right', async () => {
    await shareWithJussi(flat)
    await setMemberRecording(deps('anna'), flat, 'jussi', true)
    await removeAccess(deps('anna'), flat, 'jussi')

    await shareWithJussi(flat)

    expect(await jussiRecords()).toBe(false)
    expect(await sharing.roleOf('jussi', flat)).toBe('member')
  })
})

describe("Recording a flat's changes", () => {
  test('Granting recording rights is recorded', async () => {
    await shareWithJussi(flat)

    await setMemberRecording(deps('anna'), flat, 'jussi', true)

    expect(await recordedChanges(flat)).toContainEqual([
      'sharing.recording_granted',
      'jussi',
      'anna',
    ])
  })

  test('a member joining is recorded as the member, and an invitation is not recorded', async () => {
    const id = await inviteJussi()
    expect(await recordedChanges(flat)).toEqual([])

    await acceptInvitation(deps('jussi'), id)

    expect(await recordedChanges(flat)).toEqual([
      ['sharing.invitation_accepted', null, 'jussi'],
    ])
  })
})
