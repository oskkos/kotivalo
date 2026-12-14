// People, flats and devices for the change notifications' Workers tests,
// straight into the test database.
import { env } from 'cloudflare:workers'
import { addTestUser } from '#/test/users.server'

export const deviceEndpoint = (userId: string, n = 1) =>
  `https://fcm.googleapis.com/fcm/send/${userId}-${String(n)}`

/** A person with a display name and, by default, the switch on. */
export async function person(
  id: string,
  options: { locale?: string; changeNotifications?: boolean } = {},
): Promise<string> {
  await addTestUser(id)
  await env.DB.prepare(
    'UPDATE user SET name = ?, locale = ?, change_notifications = ? WHERE id = ?',
  )
    .bind(
      id.charAt(0).toUpperCase() + id.slice(1),
      options.locale ?? 'fi',
      options.changeNotifications === false ? 0 : 1,
      id,
    )
    .run()
  return id
}

/**
 * A flat and the people with access to it, in the order they got it, each
 * owner with an equal share from 2020.
 */
export async function sharedFlat(
  id: string,
  address: string,
  people: readonly {
    userId: string
    role?: 'owner' | 'member'
    archived?: boolean
  }[],
): Promise<string> {
  const owners = people.filter((p) => (p.role ?? 'owner') === 'owner')
  const share = Math.floor(10000 / Math.max(owners.length, 1))
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, ?, '33100', 'Tampere', 2, 485, 0, 0)",
    ).bind(id, address),
    ...people.map((p, n) =>
      env.DB.prepare(
        'INSERT INTO property_access (property_id, user_id, role, created_at, archived_at) VALUES (?, ?, ?, ?, ?)',
      ).bind(id, p.userId, p.role ?? 'owner', n + 1, p.archived ? 1 : null),
    ),
    ...owners.map((p, n) =>
      env.DB.prepare(
        "INSERT INTO ownership_periods (id, property_id, user_id, share, valid_from) VALUES (?, ?, ?, ?, '2020-01-01')",
      ).bind(
        `op-${id}-${p.userId}`,
        id,
        p.userId,
        n === 0 ? 10000 - share * (owners.length - 1) : share,
      ),
    ),
  ])
  return id
}

/** Turns push on for `count` of a person's devices, the first one newest. */
export async function devices(userId: string, count = 1): Promise<string[]> {
  const endpoints: string[] = []
  for (let n = 1; n <= count; n += 1) {
    endpoints.push(deviceEndpoint(userId, n))
    await env.DB.prepare(
      "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, 'key', 'auth', ?)",
    )
      .bind(
        `${userId}-${String(n)}`,
        userId,
        deviceEndpoint(userId, n),
        100 - n,
      )
      .run()
  }
  return endpoints
}

/** A row in the flat's change history, as `recordChange` writes one. */
export async function recordedAt(
  propertyId: string,
  actorId: string,
  at: Date,
  kind = 'transaction.created',
): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO property_changes (id, property_id, actor_id, kind, subject_id, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
  )
    .bind(crypto.randomUUID(), propertyId, actorId, kind, at.getTime())
    .run()
}

/** The tables these tests fill, children first. */
export const CHANGE_NOTIFICATION_TABLES = [
  'property_changes',
  'push_subscriptions',
  'ownership_periods',
  'plus_subscriptions',
  'property_access',
  'properties',
  'user',
] as const
