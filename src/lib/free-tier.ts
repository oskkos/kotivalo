// The free tier's limits (openspec: plus). Plain constants that the server's
// SQL rule (`server/db/plan.ts`) and the pure standing
// (`features/plus/standing.ts`) share.

/** How many counted flats a user without Plus can record on. */
export const FREE_FLAT_LIMIT = 1

/** 100 MB of storage on the free tier. */
export const FREE_STORAGE_BYTES = 100 * 1024 * 1024

/** 5 GB of storage with Kotivalo Plus. */
export const PLUS_STORAGE_BYTES = 5 * 1024 * 1024 * 1024
