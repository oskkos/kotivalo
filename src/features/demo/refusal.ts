// What the demo refuses before it runs (openspec: public-demo): every server
// function called with POST, so a new one is refused with no list to update.
// The database and the bucket refuse writes anyway (platform/read-only); this
// is what tells the visitor why, and counts what was tried.

/** The `POST` functions that only read. */
export const READS_WITH_POST: readonly string[] = ['getPushDevice']

/** The functions that send something to an AI provider. */
export const AI_FUNCTIONS: readonly string[] = [
  'readReceipt',
  'readPaper',
  'readChargeInvoice',
  'rereadChargeInvoice',
  'askTaxQuestion',
]

/** Why the demo refuses the function, if it does. */
export function refusalOf(
  method: string,
  name: string,
): 'change' | 'ai' | undefined {
  if (method !== 'POST' || READS_WITH_POST.includes(name)) {
    return undefined
  }
  return AI_FUNCTIONS.includes(name) ? 'ai' : 'change'
}
