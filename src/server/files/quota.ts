// How much a user may store (receipts and documents together), by plan: a
// limit against misuse that keeps R2 within its free tier, not exact
// accounting (openspec: plus, "Storage quota by plan"). The usage comes from
// the sizes recorded in D1, checked before storage.put() and again in the
// write (`server/db/storage-usage.ts`). There is no limit on the number of
// files.

/** 100 MB on the free tier. */
export const FREE_STORAGE_BYTES = 100 * 1024 * 1024

/** 5 GB with Kotivalo Plus. */
export const PLUS_STORAGE_BYTES = 5 * 1024 * 1024 * 1024

/** The quota of a user with or without Plus. */
export function storageLimit(hasPlus: boolean): number {
  return hasPlus ? PLUS_STORAGE_BYTES : FREE_STORAGE_BYTES
}
