// The change notifications' numbers in one place (openspec:
// change-notifications; design.md, decisions 3 and 5).

/**
 * A person's change alerts the others only when they made no other change on
 * the flat in this long before it; within it, the notification is updated
 * silently. A gap of exactly this long still groups.
 */
export const CHANGE_GROUP_GAP_MS = 10 * 60 * 1000

/**
 * The person's earlier changes read to count a group. A session longer than
 * this with no pause over `CHANGE_GROUP_GAP_MS` shows this count.
 */
export const CHANGE_GROUP_READ = 100

/**
 * Push messages (devices) one change sends at most, all of a user's devices
 * or none. Encrypting 10 and signing a token took 1.0 ms in workerd
 * (`server/push/cost.server.test.ts`, 2026-12-14; 40 took 7.0 ms), so this
 * keeps a heavy save well inside the Free plan's 10 ms of CPU. Lower it if
 * production's CPU times say otherwise (design.md, decision 6).
 */
export const CHANGE_PUSH_MAX_DEVICES = 10

/** How long a push service holds an undelivered change notification. */
export const CHANGE_PUSH_TTL_SECONDS = 24 * 60 * 60
