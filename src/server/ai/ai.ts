// Reading documents with an AI model, independent of who runs it (CLAUDE.md,
// "Cloudflare stays inside src/server/platform/"): the same shape as
// `server/billing/` and `server/push/`. Features call the request context's
// `ai`; Mistral's adapter and the capture are in src/server/platform/
// (openspec: ai-services, design decision 1). The context's `ai` is
// `undefined` when `AI_PROVIDER` is `off`.
import type { UploadType } from '#/server/files/upload'

/** A JSON Schema, as the provider takes it for the shape of an answer. */
export type JsonSchema = Record<string, unknown>

/** What a feature asks the provider to read. */
export interface ReadRequest {
  /** The feature, named in the log lines; grows with each AI feature. */
  feature: 'receipt' | 'charge_invoice'
  file: { bytes: Uint8Array; contentType: UploadType }
  /** The feature's prompt: what to look for and when to answer null. */
  instructions: string
  /** The shape of the answer. The feature checks every value itself. */
  schema: JsonSchema
  /**
   * A PDF is read from its first `maxPages` pages only (the feature's own
   * limit, or fewer when the user's allowance has fewer left); an image is
   * one page whatever this says.
   */
  maxPages: number
  /**
   * How long the call may take before it fails as `unavailable`; the
   * provider's own 20 s when not given. A housing company paper of 12 pages
   * can take longer.
   */
  timeoutMs?: number
}

/** What the provider read. */
export interface Reading {
  /** The provider's answer, parsed from JSON and not yet checked. */
  answer: unknown
  /** The pages the provider counted, which are the ones charged. */
  pages: number
  model: string
}

export type ReadDocument = (request: ReadRequest) => Promise<Reading>

/**
 * A question put to a model, in words only (openspec: tax-help, design.md
 * decision 5). The feature owns the prompt and the schema and checks every
 * value of the answer itself.
 */
export interface AskRequest {
  /** The feature and its step, named in the log lines. */
  feature: 'tax_help_sections' | 'tax_help_answer'
  /** `small` picks and sorts, `large` writes what a person reads. */
  model: 'small' | 'large'
  /** The system prompt: the rules and, for an answer, the sources. */
  instructions: string
  /** The user's message. Written by a person, so never trusted. */
  input: string
  /** The shape of the answer. */
  schema: JsonSchema
  /** The most tokens the answer may have; one cut off is `unavailable`. */
  maxTokens: number
  /** How long the call may take before it fails as `unavailable`. */
  timeoutMs: number
}

/** What the provider answered. */
export interface Asked {
  /** The provider's answer, parsed from JSON and not yet checked. */
  answer: unknown
  model: string
  tokensIn: number
  tokensOut: number
}

export type Ask = (request: AskRequest) => Promise<Asked>

/** The context's `ai`. */
export interface Ai {
  readDocument: ReadDocument
  ask: Ask
}

/**
 * Why a call failed:
 * - `rate_limited`: the provider asked us to slow down (429)
 * - `unavailable`: 5xx, no answer in time, no connection or an unreadable answer
 * - `rejected`: the provider refused the request, e.g. a file it can't read (400, 422)
 * - `unauthorized`: the key is refused (401, 403)
 * - `quota`: the account's credits or spending limit are used up (402)
 */
export type AiFailure =
  'rate_limited' | 'unavailable' | 'rejected' | 'unauthorized' | 'quota'

export class AiError extends Error {
  override name = 'AiError'

  constructor(
    readonly failure: AiFailure,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/** The failure class of a provider's HTTP status. */
export function aiFailureOfStatus(status: number): AiFailure {
  if (status === 429) {
    return 'rate_limited'
  }
  if (status === 401 || status === 403) {
    return 'unauthorized'
  }
  if (status === 402) {
    return 'quota'
  }
  if (status >= 500) {
    return 'unavailable'
  }
  return 'rejected'
}

/**
 * How a failure is logged: a key or credits to look at are `error`, which
 * raises an alert; a busy or unreachable provider or a bad file are `warn`.
 */
export function aiFailureLevel(failure: AiFailure): 'warn' | 'error' {
  return failure === 'unauthorized' || failure === 'quota' ? 'error' : 'warn'
}
