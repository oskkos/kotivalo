// The limits of reading receipts with AI (openspec: ai-services,
// receipt-reading). Shared by the server, which enforces them, and the
// browser and the purchase page, which tell them.

/** Pages a user may have read in 24 hours, shared by every AI feature. */
export const AI_PAGES_PER_DAY = 20

/** The largest file that is read, after the browser has resized an image: 2 MB. */
export const MAX_READING_BYTES = 2_097_152
