// The change history's rows for Workers tests, straight from the test
// database: a flat's changes oldest first, as `[kind, subject id, actor id]`.
import { env } from 'cloudflare:workers'

export async function recordedChanges(
  propertyId: string,
): Promise<[string, string | null, string][]> {
  const { results } = await env.DB.prepare(
    'SELECT kind, subject_id, actor_id FROM property_changes WHERE property_id = ? ORDER BY created_at, rowid',
  )
    .bind(propertyId)
    .all<{ kind: string; subject_id: string | null; actor_id: string }>()
  return results.map((row) => [row.kind, row.subject_id, row.actor_id])
}
