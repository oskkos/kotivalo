// The AI providers behind the context's `ai` (src/server/ai/ai.ts; openspec:
// ai-services):
// - mistral: Mistral OCR and chat completions on the EU endpoint over `fetch`,
//   with the file or the question inside the request. Mistral's SDK is not
//   used: one request.
// - capture (local runs, tests, CI): fixed answers, and what it was sent is
//   kept in memory, so nothing ever calls Mistral
// - stored (the demo): the readings already stored are shown, and there is no
//   provider, so a new one fails
// - off: no AI feature is offered; `createAi()` returns undefined
// AI_PROVIDER in wrangler.jsonc picks one, as PAYMENTS does.
import { z } from 'zod'
import {
  AiError,
  aiFailureLevel,
  aiFailureOfStatus,
  type Ai,
  type AiFailure,
  type Ask,
  type AskRequest,
  type Asked,
  type ReadDocument,
  type ReadRequest,
  type Reading,
} from '#/server/ai/ai'
import type { Logger } from '#/server/log/log'

/**
 * The only address the app sends AI requests to: Mistral's EU endpoint, the
 * one that processes in the EU or EEA under the organization's zero data
 * retention. Fixed here, not a setting, so no configuration can send a
 * receipt elsewhere.
 */
export const MISTRAL_URL = 'https://api.eu.mistral.ai/v1/ocr'

export const MISTRAL_MODEL = 'mistral-ocr-4-1'

/** The chat address, on the same EU host (a tax question; openspec: tax-help). */
export const MISTRAL_CHAT_URL = 'https://api.eu.mistral.ai/v1/chat/completions'

/** The chat models a question's `model` stands for. */
export const CHAT_MODELS = {
  small: 'mistral-small-2603',
  large: 'mistral-large-4-0',
} as const

/** A call that takes longer is given up and not retried. */
export const AI_TIMEOUT_MS = 20_000

const answerSchema = z.object({
  model: z.string().optional(),
  document_annotation: z.string().nullish(),
  usage_info: z.object({ pages_processed: z.number() }).partial().nullish(),
})

const chatAnswerSchema = z.object({
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({
          // Large 4 sends its reasoning as parts of its own beside the text.
          content: z.union([
            z.string(),
            z.array(
              z.object({ type: z.string(), text: z.string().optional() }),
            ),
          ]),
        }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
    })
    .nullish(),
})

/** The answer's text: the string, or the `text` parts of a list of parts. */
function textOf(
  content: string | { type: string; text?: string | undefined }[],
): string {
  if (typeof content === 'string') {
    return content
  }
  return content
    .filter((part) => part.type === 'text')
    .map((part) => part.text ?? '')
    .join('')
}

function toBase64(bytes: Uint8Array): string {
  return (bytes as Uint8Array & { toBase64(): string }).toBase64()
}

/** The request's `document`: an image or a PDF as a data URL. */
function documentOf(file: ReadRequest['file'], maxPages: number) {
  const url = `data:${file.contentType};base64,${toBase64(file.bytes)}`
  if (file.contentType === 'application/pdf') {
    return {
      document: { type: 'document_url', document_url: url },
      // Pages a PDF doesn't have are skipped, not charged and not an error.
      pages: Array.from({ length: maxPages }, (_, page) => page),
    }
  }
  return { document: { type: 'image_url', image_url: url } }
}

export function createMistralAi(options: {
  apiKey: string
  log: Logger
  fetch?: typeof fetch
  now?: () => Date
  timeoutMs?: number
}): Ai {
  // Called through a closure: Workers throws "Illegal invocation" when the
  // global fetch is called detached from its receiver.
  const doFetch =
    options.fetch ??
    ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
  const now = options.now ?? (() => new Date())
  const timeoutMs = options.timeoutMs ?? AI_TIMEOUT_MS

  async function call(request: ReadRequest): Promise<Reading> {
    const body = {
      model: MISTRAL_MODEL,
      ...documentOf(request.file, request.maxPages),
      document_annotation_format: {
        type: 'json_schema',
        json_schema: {
          name: request.feature,
          schema: request.schema,
          strict: true,
        },
      },
      document_annotation_prompt: request.instructions,
      include_image_base64: false,
    }
    let response: Response
    try {
      response = await doFetch(MISTRAL_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(request.timeoutMs ?? timeoutMs),
      })
    } catch (cause) {
      throw new AiError('unavailable', 'Could not reach the AI provider', {
        cause,
      })
    }
    if (!response.ok) {
      // The status only: the body may echo what was sent.
      throw new AiError(
        aiFailureOfStatus(response.status),
        `The AI provider responded ${String(response.status)}`,
      )
    }
    let answer: z.infer<typeof answerSchema>
    let annotation: unknown
    try {
      answer = answerSchema.parse(await response.json())
      annotation = JSON.parse(answer.document_annotation ?? 'null')
    } catch (cause) {
      throw new AiError(
        'unavailable',
        'The AI provider sent an unreadable answer',
        { cause },
      )
    }
    return {
      answer: annotation,
      pages: answer.usage_info?.pages_processed ?? 1,
      model: answer.model ?? MISTRAL_MODEL,
    }
  }

  /**
   * Runs a call and logs it as `ai.call_succeeded` or `ai.call_failed`: the
   * feature, the model (the answer's own, when it names one), the figures of
   * the answer and the time, never what was sent or answered.
   */
  async function logged<T>(
    feature: string,
    model: string,
    run: () => Promise<T>,
    figures: (result: T) => Record<string, unknown>,
  ): Promise<T> {
    const started = now().getTime()
    try {
      const result = await run()
      options.log.info('ai.call_succeeded', {
        feature,
        model,
        ...figures(result),
        durationMs: now().getTime() - started,
      })
      return result
    } catch (error) {
      const failure: AiFailure =
        error instanceof AiError ? error.failure : 'unavailable'
      const fields = {
        feature,
        model,
        failure,
        durationMs: now().getTime() - started,
      }
      if (aiFailureLevel(failure) === 'error') {
        options.log.error('ai.call_failed', fields, error)
      } else {
        options.log.warn('ai.call_failed', fields)
      }
      throw error instanceof AiError
        ? error
        : new AiError('unavailable', 'The AI call failed', { cause: error })
    }
  }

  async function chat(request: AskRequest): Promise<Asked> {
    const model = CHAT_MODELS[request.model]
    const body = {
      model,
      temperature: 0,
      max_tokens: request.maxTokens,
      // Only the large model reasons; low keeps an answer to seconds.
      ...(request.model === 'large' ? { reasoning_effort: 'low' } : {}),
      messages: [
        { role: 'system', content: request.instructions },
        { role: 'user', content: request.input },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: request.feature,
          strict: true,
          schema: request.schema,
        },
      },
    }
    let response: Response
    try {
      response = await doFetch(MISTRAL_CHAT_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(request.timeoutMs),
      })
    } catch (cause) {
      throw new AiError('unavailable', 'Could not reach the AI provider', {
        cause,
      })
    }
    if (!response.ok) {
      throw new AiError(
        aiFailureOfStatus(response.status),
        `The AI provider responded ${String(response.status)}`,
      )
    }
    try {
      const parsed = chatAnswerSchema.parse(await response.json())
      const choice = parsed.choices[0]
      // An answer cut off at the token limit is not an answer.
      if (choice.finish_reason !== 'stop') {
        throw new Error('The answer was cut off')
      }
      return {
        answer: JSON.parse(textOf(choice.message.content)),
        model: parsed.model ?? model,
        tokensIn: parsed.usage?.prompt_tokens ?? 0,
        tokensOut: parsed.usage?.completion_tokens ?? 0,
      }
    } catch (cause) {
      throw new AiError(
        'unavailable',
        'The AI provider sent an unreadable answer',
        { cause },
      )
    }
  }

  const readDocument: ReadDocument = (request) =>
    logged(
      request.feature,
      MISTRAL_MODEL,
      () => call(request),
      (reading) => ({ model: reading.model, pages: reading.pages }),
    )

  const ask: Ask = (request) =>
    logged(
      request.feature,
      CHAT_MODELS[request.model],
      () => chat(request),
      (asked) => ({
        model: asked.model,
        tokensIn: asked.tokensIn,
        tokensOut: asked.tokensOut,
      }),
    )

  return { readDocument, ask }
}

/** What the capture answers, by the test header `x-test-reading`. */
const RECEIPT = {
  kind: 'receipt',
  total: 64.15,
  date: '2026-11-14',
  vendor: 'Rauta-Esimerkki Oy',
  description: 'Seinämaali ja maalitela',
  category: 'annual_repair',
}

const NOTHING = {
  kind: 'receipt',
  total: null,
  date: null,
  vendor: null,
  description: null,
  category: null,
}

const RECEIPT_ANSWERS: Record<string, unknown> = {
  receipt: RECEIPT,
  invoice: {
    kind: 'invoice',
    total: 121.36,
    date: '2026-05-18',
    vendor: 'LV-Huolto J.Kork',
    description: 'Suihkuletkun vaihto',
    category: 'annual_repair',
  },
  housing_charge: {
    kind: 'housing_charge',
    total: 187.5,
    date: '2026-11-01',
    vendor: 'As Oy Esimerkkikatu',
    description: 'Hoitovastike',
    category: null,
  },
  other: { ...NOTHING, kind: 'other' },
  empty: NOTHING,
  negative: { ...RECEIPT, total: -64.15 },
  future: { ...RECEIPT, date: '2999-01-01' },
  no_category: { ...RECEIPT, category: null },
}

/** A charge invoice line as the model gives it: euros, snake_case. */
function line(
  type: string,
  name: string,
  monthlyAmount: number | null,
  more: Record<string, unknown> = {},
) {
  return {
    type,
    name,
    premises: 'any',
    unit_price: null,
    basis: null,
    quantity: null,
    monthly_amount: monthlyAmount,
    ...more,
  }
}

/** The treatment of a document that states none. */
const NO_TREATMENT = {
  treatment: 'not_stated',
  decided: null,
  from: null,
  quote: null,
}

const YEAR_LINES = [
  line('maintenance', 'Hoitovastike A 6', 228),
  line('financing', 'Pääomavastike 1', 93.1),
  line('water', 'Vesimaksu', 44, {
    unit_price: 22,
    basis: 'person',
    quantity: 2,
  }),
  line('telecom', 'Tietoliikenne', 6.9),
]

const YEAR_PERIOD = {
  start: '2027-01-01',
  end: '2027-12-31',
  monthly_total: 372,
  lines: YEAR_LINES,
}

/** What fills in the document form: a name and the paper's own date, or the one it is about. */
function named(
  name: string | null,
  date: string | null = null,
  aboutDate: string | null = null,
) {
  return { name, date, about_date: aboutDate, ...nothingToSay() }
}

/** A point of a capture's summary, on page 1 unless told. */
function point(text: string, status = 'info', page = 1) {
  return { text, status, page }
}

/** A date of a capture's summary. */
function dated(date: string, what: string, time: string | null = null) {
  return { date, time, what, page: 1 }
}

/** No summary and no dates: what most answers say. */
function nothingToSay(
  summary: unknown[] = [],
  dates: unknown[] = [],
): { summary: unknown[]; dates: unknown[] } {
  return { summary, dates }
}

const CHARGE_INVOICE = {
  kind: 'charge_invoice',
  category: 'charges',
  company: 'As Oy Esimerkkikatu',
  unit: 'A 6',
  periods: [YEAR_PERIOD],
  financing_treatment: NO_TREATMENT,
  ...named('Vastikelasku 1/2027–12/2027', '2026-12-01'),
}

const CHARGE_NOTICE = {
  kind: 'charge_notice',
  category: 'notice',
  company: 'As Oy Esimerkkikatu',
  unit: null,
  periods: [
    {
      start: '2027-01-01',
      end: null,
      monthly_total: null,
      lines: [
        line('maintenance', 'Hoitovastike', null, {
          unit_price: 4.8,
          basis: 'area',
        }),
        line('financing', 'Pääomavastike', null, {
          unit_price: 1.7,
          basis: 'area',
        }),
      ],
    },
  ],
  financing_treatment: {
    treatment: 'income',
    decided: true,
    from: null,
    quote: 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.',
  },
  ...named('Vastikeilmoitus 2027', '2026-11-20'),
  ...nothingToSay([
    point(
      'Lukitus uusitaan Abloy Easy -avaimilla; urakan kustannus on enintään 27 000 euroa.',
      'decided',
    ),
    point(
      'Hallitukselle myönnettiin valtuudet tilata kameravalvonta piha-alueille.',
      'decided',
    ),
  ]),
}

const CHARGE_INVOICE_ANSWERS: Record<string, unknown> = {
  charge_invoice: CHARGE_INVOICE,
  // Two periods: the maintenance charge changes in July.
  charge_invoice_two_periods: {
    ...CHARGE_INVOICE,
    periods: [
      {
        ...YEAR_PERIOD,
        end: '2027-06-30',
      },
      {
        ...YEAR_PERIOD,
        start: '2027-07-01',
        monthly_total: 380,
        lines: [
          line('maintenance', 'Hoitovastike A 6', 236),
          ...YEAR_LINES.slice(1),
        ],
      },
    ],
  },
  // The financing line is missing, so the lines don't add up to the total.
  charge_invoice_unbalanced: {
    ...CHARGE_INVOICE,
    periods: [
      { ...YEAR_PERIOD, lines: [YEAR_LINES[0], ...YEAR_LINES.slice(2)] },
    ],
  },
  // Two financing lines no charge of the flat is named after: a choice is needed.
  charge_invoice_two_financing: {
    ...CHARGE_INVOICE,
    periods: [
      {
        ...YEAR_PERIOD,
        monthly_total: 71,
        lines: [
          line('financing', 'Pääomavastike 4', 45),
          line('financing', 'Pääomavastike 5', 26),
        ],
      },
    ],
  },
  charge_invoice_no_start: {
    ...CHARGE_INVOICE,
    periods: [{ ...YEAR_PERIOD, start: null, end: null }],
  },
  // A notice gives unit prices only, and the treatment the meeting decided.
  charge_notice: CHARGE_NOTICE,
  // The treatment is only proposed.
  charge_notice_proposed: {
    ...CHARGE_NOTICE,
    financing_treatment: {
      ...CHARGE_NOTICE.financing_treatment,
      decided: false,
    },
  },
  // Capitalised, from the financial year's first day.
  charge_notice_capitalised: {
    ...CHARGE_NOTICE,
    financing_treatment: {
      treatment: 'fund',
      decided: true,
      from: '2027-01-01',
      quote:
        'Yhtiökokous päätti, että rahoitusvastikkeet rahastoidaan tilikaudesta 2027 alkaen.',
    },
  },
  // Financial statements: no charges, only the treatment from a sentence that
  // names the financing charges.
  financial_statement: {
    kind: 'other',
    category: 'financial_statement',
    company: 'As Oy Esimerkkikatu',
    unit: null,
    periods: [],
    financing_treatment: {
      treatment: 'income',
      decided: true,
      from: '2026-01-01',
      quote:
        'Rahoitusvastikkeet on tuloutettu tilikaudella 2026 yhtiökokouksen päätöksen mukaisesti.',
    },
    ...named('Tilinpäätös 2026', null, '2026-12-31'),
  },
  // A sentence only about the loan share payments: no treatment may follow.
  loan_shares_only: {
    kind: 'other',
    category: 'financial_statement',
    company: 'As Oy Esimerkkikatu',
    unit: null,
    periods: [],
    financing_treatment: {
      treatment: 'fund',
      decided: true,
      from: null,
      quote: 'Päätettiin osakkaiden lainaosuuksien rahastoinnista.',
    },
    ...named('Tilinpäätös 2026', null, '2026-12-31'),
  },
  // A meeting invitation of 36 pages, so a reading is cut at its page limit.
  long_paper: {
    kind: 'other',
    category: 'meeting_invitation',
    company: 'As Oy Esimerkkikatu',
    unit: null,
    periods: [],
    financing_treatment: NO_TREATMENT,
    ...named('Yhtiökokouskutsu 7.4.2027', '2027-03-10'),
  },
  // Minutes: no date of their own, only the day of the meeting.
  minutes: {
    kind: 'other',
    category: 'minutes',
    company: 'As Oy Esimerkkikatu',
    unit: null,
    periods: [],
    financing_treatment: NO_TREATMENT,
    ...named('Yhtiökokouksen pöytäkirja 7.4.2026', null, '2026-04-07'),
    // The year is wrong on purpose: a point to correct.
    ...nothingToSay([
      point('Julkisivun kuntotutkimus tehdään vuonna 2025.'),
      point('Putkiremontin urakkatarjoukset pyydetään syksyllä.', 'proposed'),
    ]),
  },
  // A notice that names the days of an inspection and of a handing out.
  notice_dates: {
    kind: 'other',
    category: 'notice',
    company: 'As Oy Esimerkkikatu',
    unit: null,
    periods: [],
    financing_treatment: NO_TREATMENT,
    ...named('Hallituksen tiedote 21.8.2026', '2026-08-21'),
    ...nothingToSay(
      [
        point('Huoneistojen ovet tarkastetaan jokaisessa huoneistossa.'),
        point('Uudet kulkutunnisteet jaetaan kerhotilassa.'),
      ],
      [
        dated('2026-09-08', 'Uusien kulkutunnisteiden jako', '17:00'),
        dated('2026-09-03', 'Huoneisto-ovien kuntotarkastus'),
      ],
    ),
  },
  // A notice that prints a name and no date, and no category.
  notice_no_date: {
    kind: 'other',
    category: null,
    company: 'As Oy Esimerkkikatu',
    unit: null,
    periods: [],
    financing_treatment: NO_TREATMENT,
    ...named('Pihatalkoot'),
  },
  // Nothing to fill in: no name, no date, no category.
  other: {
    kind: 'other',
    category: null,
    company: null,
    unit: null,
    periods: [],
    financing_treatment: NO_TREATMENT,
    ...named(null),
  },
}

/** The pages of the file a capture answer stands for; one when not listed. */
const ANSWER_PAGES: Record<string, number> = { long_paper: 36 }

/** The capture's answers by feature, and the scenario each uses by default. */
const ANSWERS: Record<
  ReadRequest['feature'],
  { scenarios: Record<string, unknown>; fallback: string }
> = {
  receipt: { scenarios: RECEIPT_ANSWERS, fallback: 'receipt' },
  charge_invoice: {
    scenarios: CHARGE_INVOICE_ANSWERS,
    fallback: 'charge_invoice',
  },
}

/** How long the capture's `slow` answer takes, so a browser test can act meanwhile. */
export const CAPTURE_SLOW_MS = 1500

/** What the capture was asked to read, for tests. */
export interface CapturedReading {
  feature: ReadRequest['feature']
  contentType: ReadRequest['file']['contentType']
  size: number
  maxPages: number
  timeoutMs: number | undefined
  instructions: string
  schema: ReadRequest['schema']
}

const captured: CapturedReading[] = []

/** For tests: what the capture was sent, and a way to start from none. */
export const capturedReadings = {
  all: (): readonly CapturedReading[] => [...captured],
  last: (): CapturedReading | undefined => captured.at(-1),
  clear: (): void => {
    captured.length = 0
  },
}

/**
 * The capture: keeps the request and answers from `ANSWERS` by `scenario`, the
 * request's `x-test-reading` (the default is the feature's own first answer). `fail` is a failed
 * call, `slow` the default answer after `CAPTURE_SLOW_MS`. An unknown name is a bug in
 * the test, so it throws.
 */
export function createCaptureAi(options: {
  scenario?: string | null
  /** The request's `x-test-question`: how a tax question is answered. */
  questionScenario?: string | null
  sleep?: (ms: number) => Promise<void>
}): Ai {
  const sleep =
    options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  return {
    async readDocument(request) {
      captured.push({
        feature: request.feature,
        contentType: request.file.contentType,
        size: request.file.bytes.byteLength,
        maxPages: request.maxPages,
        timeoutMs: request.timeoutMs,
        instructions: request.instructions,
        schema: request.schema,
      })
      const { scenarios, fallback } = ANSWERS[request.feature]
      const scenario = options.scenario ?? fallback
      if (scenario === 'fail') {
        throw new AiError('unavailable', 'The capture was told to fail')
      }
      if (scenario === 'slow') {
        await sleep(CAPTURE_SLOW_MS)
        return { answer: scenarios[fallback], pages: 1, model: 'capture' }
      }
      if (!(scenario in scenarios)) {
        throw new Error(
          `Unknown x-test-reading "${scenario}" for ${request.feature}`,
        )
      }
      // A PDF is read up to the pages it was asked for; an image is one page.
      const pages =
        request.file.contentType === 'application/pdf'
          ? Math.min(request.maxPages, ANSWER_PAGES[scenario] ?? 1)
          : 1
      return { answer: scenarios[scenario], pages, model: 'capture' }
    },
    async ask(request) {
      capturedAsks.push({
        feature: request.feature,
        model: request.model,
        instructions: request.instructions,
        input: request.input,
        schema: request.schema,
        maxTokens: request.maxTokens,
        timeoutMs: request.timeoutMs,
      })
      const scenario = options.questionScenario ?? 'answered'
      const answering = request.feature === 'tax_help_answer'
      if (scenario === 'fail' || (scenario === 'cut_off' && answering)) {
        throw new AiError('unavailable', 'The capture was told to fail')
      }
      if (scenario === 'slow') {
        await sleep(CAPTURE_SLOW_MS)
      }
      const answers =
        QUESTION_ANSWERS[
          scenario === 'slow' || scenario === 'cut_off' ? 'answered' : scenario
        ]
      if (answers === undefined) {
        throw new Error(`Unknown x-test-question "${scenario}"`)
      }
      return {
        answer: answering ? answers.answer : answers.sections,
        model: 'capture',
        tokensIn: 1,
        tokensOut: 1,
      }
    },
  }
}

/**
 * What the capture answers a tax question, by the test header
 * `x-test-question` (openspec: tax-help). The picked sections and the
 * sentences quoted are ones the guidance has: K14 is the section on furniture
 * and appliances.
 */
const PICK = { aihe: 'vuokratulo', kohdat: ['K14'] }

const ANSWER = {
  answerable: true,
  quotes: ['K14.3', 'K14.4'],
  answer:
    'Jääkaapin hankintameno voidaan vähentää kerralla vuosimenona, jos se on enintään 1 200 euroa. Kalliimman laitteen hankintameno vähennetään poistoina.',
}

const NOT_FOUND = { answerable: false, quotes: [], answer: '' }

/** The capture's answer to each step of a question, by scenario. */
const QUESTION_ANSWERS: Partial<
  Record<string, { sections: unknown; answer: unknown }>
> = {
  answered: { sections: PICK, answer: ANSWER },
  // The guidance doesn't cover it.
  not_found: { sections: PICK, answer: NOT_FOUND },
  // Not a flat in a housing company, or not about rental income: no second call.
  outside: {
    sections: { aihe: 'rajattu', kohdat: [] },
    answer: NOT_FOUND,
  },
  not_tax: {
    sections: { aihe: 'muu', kohdat: [] },
    answer: NOT_FOUND,
  },
  // Markup in the answer: the page must show it as text.
  markup: {
    sections: PICK,
    answer: {
      ...ANSWER,
      answer:
        '**Kyllä**, <b>kerralla</b> [lue lisää](https://example.test/) <img src=x onerror=alert(1)>',
    },
  },
}

/** What the capture was asked, for tests. */
export interface CapturedQuestion {
  feature: AskRequest['feature']
  model: AskRequest['model']
  instructions: string
  input: string
  schema: AskRequest['schema']
  maxTokens: number
  timeoutMs: number
}

const capturedAsks: CapturedQuestion[] = []

/** For tests: what the capture was asked, and a way to start from none. */
export const capturedQuestions = {
  all: (): readonly CapturedQuestion[] => [...capturedAsks],
  last: (): CapturedQuestion | undefined => capturedAsks.at(-1),
  clear: (): void => {
    capturedAsks.length = 0
  },
}

export interface AiEnv {
  AI_PROVIDER: string
  MISTRAL_API_KEY?: string
}

/** No provider behind the AI features: every call fails, nothing is sent. */
function createStoredAi(): Ai {
  const fail = () =>
    Promise.reject(new AiError('unavailable', 'AI_PROVIDER is "stored"'))
  return { readDocument: fail, ask: fail }
}

/**
 * The provider for this environment, or undefined when AI is off.
 * Misconfiguration fails loudly, naming the setting and never the key.
 * `scenario` (the request's `x-test-reading`) and `questionScenario` (`x-test-question`) are honoured only by the capture,
 * so a header can never change what the real provider does.
 */
export function createAi(
  env: AiEnv,
  options: {
    log: Logger
    scenario?: string | null
    questionScenario?: string | null
    fetch?: typeof fetch
  },
): Ai | undefined {
  switch (env.AI_PROVIDER) {
    case 'off':
      return undefined
    case 'stored':
      return createStoredAi()
    case 'capture':
      return createCaptureAi({
        scenario: options.scenario,
        questionScenario: options.questionScenario,
      })
    case 'mistral': {
      if (!env.MISTRAL_API_KEY) {
        throw new Error(
          'AI_PROVIDER is "mistral" but MISTRAL_API_KEY is not set',
        )
      }
      return createMistralAi({
        apiKey: env.MISTRAL_API_KEY,
        log: options.log,
        fetch: options.fetch,
      })
    }
    default:
      throw new Error(`Unknown AI_PROVIDER "${env.AI_PROVIDER}"`)
  }
}
