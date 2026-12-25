// Text that only this server can have made (openspec: read-paper-on-file-choice,
// design decision 2): a value sealed for a purpose, handed to the browser and
// read back later. Not encrypted, only signed: anyone may read it, nobody may
// change it or make one. The signing is in src/server/platform/seal.server.ts.

/** The context's `seal`. */
export interface Seal {
  /** `value` as text that `open` takes back, with a signature for `purpose`. */
  seal(purpose: string, value: string): Promise<string>
  /**
   * The value `seal` was given for the same purpose, or `undefined` for
   * anything it didn't make: a changed text, one of another purpose or of
   * another secret, or garbage.
   */
  open(purpose: string, text: string): Promise<string | undefined>
}
