// Stores a signed lease as a tenancy's document, from the new tenant form and
// from marking a contract made (openspec: documents, "Attaching the lease on
// the new tenant form"; tenancies, "Marking a tenancy's contract made").
// Kept apart from lease.ts, which is pure; a .tsx because it calls a server function (the layers).
import { addDocument } from '#/features/documents/functions'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import { leaseName } from './lease'

/**
 * Stores the lease of a tenancy already saved, dated on the day its contract
 * was made. Returns why it wasn't stored, if it wasn't: the tenancy stays.
 */
export async function storeLease(lease: {
  propertyId: string
  file: File
  tenancyId: string
  tenantName: string
  /** The day the contract was made, as the document form takes a date. */
  date: string
}): Promise<string | undefined> {
  const data = new FormData()
  data.set('propertyId', lease.propertyId)
  data.set('kind', 'lease')
  data.set('category', '')
  data.set('name', leaseName(lease.tenantName))
  data.set('date', lease.date)
  data.set('tenancyId', lease.tenancyId)
  data.set('file', lease.file)
  try {
    const result = await addDocument({ data })
    return result.ok ? undefined : result.reason
  } catch (error) {
    clientLog.error('document.save_failed', {}, error)
    return failureReason(error)
  }
}
