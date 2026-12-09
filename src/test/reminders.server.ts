// Landlords and flats for the reminder runs' Workers tests: each flat has a
// tenant from 2027-01-01 whose January rent, due on the 5th, is unpaid.
import { env } from 'cloudflare:workers'
import { grantPlus } from '#/test/plus'
import { addTestUser } from '#/test/users.server'

/** A user with Plus who owns a flat whose January 2027 rent is unpaid. */
export async function landlord(n: number, flats = 1) {
  const id = `user-${String(n).padStart(3, '0')}`
  await addTestUser(id)
  await grantPlus(id)
  await env.DB.prepare('UPDATE user SET name = ? WHERE id = ?')
    .bind(`Omistaja ${String(n)}`, id)
    .run()
  for (let f = 0; f < flats; f += 1) {
    await flatWithTenant(id, `${id}-flat-${String(f)}`)
  }
  return id
}

export async function flatWithTenant(ownerId: string, flatId: string) {
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, ?, '33100', 'Tampere', 2, 485, 0, 0)",
    ).bind(flatId, `Koivupolku ${flatId}`),
    env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, 'owner', 0)",
    ).bind(flatId, ownerId),
    env.DB.prepare(
      "INSERT INTO ownership_periods (id, property_id, user_id, share, valid_from) VALUES (?, ?, ?, 10000, '2020-01-01')",
    ).bind(`op-${flatId}`, flatId, ownerId),
    env.DB.prepare(
      `INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at)
       VALUES (?, ?, 'Mikko Lehtinen', 'open_ended', '2026-12-01', '2027-01-01', 5, ?, 0, 0)`,
    ).bind(`t-${flatId}`, flatId, ownerId),
    env.DB.prepare(
      "INSERT INTO tenancy_rents (id, tenancy_id, amount, valid_from) VALUES (?, ?, 89000, '2027-01-01')",
    ).bind(`tr-${flatId}`, `t-${flatId}`),
  ])
}
