import { beforeEach, describe, expect, test } from 'vitest'
import { AiError } from '#/server/ai/ai'
import {
  capturedQuestions,
  capturedReadings,
  CHAT_MODELS,
  createAi,
  createCaptureAi,
  createMistralAi,
  MISTRAL_CHAT_URL,
  MISTRAL_MODEL,
  MISTRAL_URL,
} from './ai.server'
import { createCaptureLogger } from './logger.server'

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
const pdf = new TextEncoder().encode('%PDF-1.7 six pages')
const request = (
  file: { bytes: Uint8Array; contentType: 'image/jpeg' | 'application/pdf' } = {
    bytes: jpeg,
    contentType: 'image/jpeg',
  },
  maxPages = 4,
) => ({
  feature: 'receipt' as const,
  file,
  instructions: 'Read the receipt.',
  schema: { type: 'object' },
  maxPages,
})

const annotation = {
  kind: 'receipt',
  total: 64.15,
  date: '2026-11-14',
  vendor: 'Rauta-Esimerkki Oy',
}

const ocrAnswer = (pages = 1) =>
  new Response(
    JSON.stringify({
      model: MISTRAL_MODEL,
      document_annotation: JSON.stringify(annotation),
      usage_info: { pages_processed: pages },
    }),
  )

const question = (
  feature: 'tax_help_sections' | 'tax_help_answer' = 'tax_help_sections',
  model: 'small' | 'large' = 'small',
) => ({
  feature,
  model,
  instructions: 'Pick the sections.',
  input: 'Voinko vähentää 900 euron jääkaapin kerralla?',
  schema: { type: 'object' },
  maxTokens: 300,
  timeoutMs: 10_000,
})

const picked = { aihe: 'vuokratulo', kohdat: ['K14'] }

/** A chat completion as Mistral answers it. */
const chatAnswer = (
  content: unknown = JSON.stringify(picked),
  finishReason = 'stop',
  usage: unknown = { prompt_tokens: 1200, completion_tokens: 30 },
) =>
  new Response(
    JSON.stringify({
      model: 'mistral-small-2603',
      choices: [
        {
          finish_reason: finishReason,
          message: { role: 'assistant', content },
        },
      ],
      usage,
    }),
  )

interface Call {
  url: string
  headers: Headers
  body: Record<string, unknown>
}

/** A `fetch` that answers from a list, in order, and records what it got. */
function scriptedFetch(...answers: (Response | Error)[]) {
  const calls: Call[] = []
  const remaining = [...answers]
  const doFetch = (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: input instanceof Request ? input.url : input.toString(),
      headers: new Headers(init?.headers),
      body: JSON.parse(
        typeof init?.body === 'string' ? init.body : '{}',
      ) as Record<string, unknown>,
    })
    const answer = remaining.shift()
    if (answer === undefined) {
      throw new Error('Unexpected request')
    }
    return answer instanceof Error
      ? Promise.reject(answer)
      : Promise.resolve(answer)
  }
  return { calls, fetch: doFetch }
}

function mistral(...answers: (Response | Error)[]) {
  const scripted = scriptedFetch(...answers)
  const logged = createCaptureLogger()
  const ai = createMistralAi({
    apiKey: 'test-key',
    log: logged.log,
    fetch: scripted.fetch,
  })
  return { ai, lines: logged.lines, calls: scripted.calls }
}

describe('Where AI processing happens', () => {
  test('A reading goes to the EU endpoint', async () => {
    const { ai, calls } = mistral(ocrAnswer())

    const reading = await ai.readDocument(request())

    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe('https://api.eu.mistral.ai/v1/ocr')
    expect(MISTRAL_URL).toBe('https://api.eu.mistral.ai/v1/ocr')
    expect(calls[0]?.headers.get('authorization')).toBe('Bearer test-key')
    expect(calls[0]?.body).toMatchObject({
      model: 'mistral-ocr-4-1',
      include_image_base64: false,
      document: {
        type: 'image_url',
        image_url: `data:image/jpeg;base64,${btoa(String.fromCharCode(...jpeg))}`,
      },
      document_annotation_prompt: 'Read the receipt.',
      document_annotation_format: {
        type: 'json_schema',
        json_schema: { strict: true, schema: { type: 'object' } },
      },
    })
    expect(calls[0]?.body).not.toHaveProperty('pages')
    expect(reading).toEqual({
      answer: annotation,
      pages: 1,
      model: 'mistral-ocr-4-1',
    })
  })

  test('A tax question goes to the EU endpoint', async () => {
    const { ai, calls } = mistral(
      chatAnswer(),
      chatAnswer(JSON.stringify({ answerable: false, quotes: [], answer: '' })),
    )

    const first = await ai.ask(question())
    await ai.ask(question('tax_help_answer', 'large'))

    expect(MISTRAL_CHAT_URL).toBe(
      'https://api.eu.mistral.ai/v1/chat/completions',
    )
    expect(calls.map(({ url }) => url)).toEqual([
      MISTRAL_CHAT_URL,
      MISTRAL_CHAT_URL,
    ])
    expect(calls.map(({ body }) => body.model)).toEqual([
      'mistral-small-2603',
      'mistral-large-4-0',
    ])
    expect(CHAT_MODELS).toEqual({
      small: 'mistral-small-2603',
      large: 'mistral-large-4-0',
    })
    expect(calls[0]?.headers.get('authorization')).toBe('Bearer test-key')
    for (const { body } of calls) {
      expect(body).not.toHaveProperty('prompt_cache_key')
      expect(body).toMatchObject({
        temperature: 0,
        messages: [
          { role: 'system', content: 'Pick the sections.' },
          {
            role: 'user',
            content: 'Voinko vähentää 900 euron jääkaapin kerralla?',
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { strict: true, schema: { type: 'object' } },
        },
      })
    }
    // Only the large model reasons, and at the lowest effort.
    expect(calls[0]?.body).not.toHaveProperty('reasoning_effort')
    expect(calls[1]?.body).toMatchObject({ reasoning_effort: 'low' })
    expect(calls[0]?.body.max_tokens).toBe(300)
    expect(first).toEqual({
      answer: picked,
      model: 'mistral-small-2603',
      tokensIn: 1200,
      tokensOut: 30,
    })
  })

  test('an answer is read from a string and from parts, reasoning left out', async () => {
    const { ai } = mistral(
      chatAnswer([
        { type: 'thinking', thinking: [{ type: 'text', text: 'Hmm' }] },
        { type: 'text', text: '{"aihe":"vuokratulo",' },
        { type: 'text', text: '"kohdat":["K14"]}' },
      ]),
    )

    await expect(ai.ask(question())).resolves.toMatchObject({ answer: picked })
  })

  test.each([
    [
      'cut off at the token limit',
      chatAnswer(JSON.stringify(picked), 'length'),
    ],
    ['not JSON', chatAnswer('Kyllä voit.')],
    ['without a choice', new Response(JSON.stringify({ choices: [] }))],
  ])('an answer %s is unavailable', async (_name, answer) => {
    const { ai } = mistral(answer)

    await expect(ai.ask(question())).rejects.toMatchObject({
      failure: 'unavailable',
    })
  })

  test('A PDF is read from its first four pages', async () => {
    const { ai, calls } = mistral(ocrAnswer(4))

    const reading = await ai.readDocument(
      request({ bytes: pdf, contentType: 'application/pdf' }),
    )

    expect(calls[0]?.body).toMatchObject({
      pages: [0, 1, 2, 3],
      document: { type: 'document_url' },
    })
    expect(
      (calls[0]?.body.document as Record<string, string>).document_url,
    ).toMatch(/^data:application\/pdf;base64,/)
    expect(reading.pages).toBe(4)
  })

  test('A housing company paper is read from its first 12 pages', async () => {
    const { ai, calls } = mistral(ocrAnswer(12))

    const reading = await ai.readDocument(
      request({ bytes: pdf, contentType: 'application/pdf' }, 12),
    )

    expect(calls[0]?.body).toMatchObject({
      pages: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    })
    expect(reading.pages).toBe(12)
  })

  test('A PDF is read from the pages the allowance has left', async () => {
    const { ai, calls } = mistral(ocrAnswer(3))

    await ai.readDocument(
      request({ bytes: pdf, contentType: 'application/pdf' }, 3),
    )

    expect(calls[0]?.body).toMatchObject({ pages: [0, 1, 2] })
  })

  test('Tests never call Mistral', async () => {
    capturedReadings.clear()
    const ai = createCaptureAi({})

    const reading = await ai.readDocument(request())

    expect(reading.answer).toMatchObject({ kind: 'receipt', total: 64.15 })
    expect(capturedReadings.all()).toHaveLength(1)
    expect(capturedReadings.last()?.contentType).toBe('image/jpeg')
  })

  test('The demo shows stored readings and makes none', async () => {
    capturedReadings.clear()
    const { log } = createCaptureLogger()
    let requests = 0
    const ai = createAi(
      { AI_PROVIDER: 'stored' },
      {
        log,
        fetch: () => {
          requests += 1
          return Promise.resolve(new Response())
        },
      },
    )

    // Defined, so the features show their cards and the readings in them.
    expect(ai).toBeDefined()
    await expect(ai?.readDocument(request())).rejects.toBeInstanceOf(AiError)
    expect(requests).toBe(0)
    expect(capturedReadings.all()).toHaveLength(0)
  })

  test('AI can be turned off', () => {
    const { log } = createCaptureLogger()

    expect(createAi({ AI_PROVIDER: 'off' }, { log })).toBeUndefined()
  })

  test('a Mistral setting without its key fails loudly, and an unknown one too', () => {
    const { log } = createCaptureLogger()

    expect(() => createAi({ AI_PROVIDER: 'mistral' }, { log })).toThrow(
      'MISTRAL_API_KEY',
    )
    expect(() => createAi({ AI_PROVIDER: 'other' }, { log })).toThrow(
      'AI_PROVIDER',
    )
  })

  test('the capture answers by the test header and only the capture reads it', async () => {
    const { log } = createCaptureLogger()
    const capture = createAi(
      { AI_PROVIDER: 'capture' },
      { log, scenario: 'invoice' },
    )

    expect((await capture?.readDocument(request()))?.answer).toMatchObject({
      kind: 'invoice',
      total: 121.36,
    })
    await expect(
      createCaptureAi({ scenario: 'fail' }).readDocument(request()),
    ).rejects.toMatchObject({ failure: 'unavailable' })
    await expect(
      createCaptureAi({ scenario: 'nonsense' }).readDocument(request()),
    ).rejects.toThrow('x-test-reading')
  })

  test('the capture answers a charge invoice by its own scenarios', async () => {
    const ask = (scenario?: string) =>
      createCaptureAi({ scenario }).readDocument({
        ...request(),
        feature: 'charge_invoice',
      })

    expect((await ask()).answer).toMatchObject({
      kind: 'charge_invoice',
      unit: 'A 6',
      periods: [{ start: '2027-01-01', monthly_total: 372 }],
    })
    expect(
      ((await ask('charge_invoice_two_periods')).answer as { periods: [] })
        .periods,
    ).toHaveLength(2)
    expect(
      (
        (await ask('charge_invoice_unbalanced')).answer as {
          periods: { lines: [] }[]
        }
      ).periods[0].lines,
    ).toHaveLength(3)
    expect(
      (
        (await ask('charge_invoice_two_financing')).answer as {
          periods: { lines: { type: string }[] }[]
        }
      ).periods[0].lines.map((l) => l.type),
    ).toEqual(['financing', 'financing'])
    expect((await ask('charge_invoice_no_start')).answer).toMatchObject({
      periods: [{ start: null }],
    })
    expect((await ask('charge_notice')).answer).toMatchObject({
      kind: 'charge_notice',
      financing_treatment: { treatment: 'income', decided: true },
    })
    expect((await ask('charge_notice_proposed')).answer).toMatchObject({
      financing_treatment: { treatment: 'income', decided: false },
    })
    expect((await ask('charge_notice_capitalised')).answer).toMatchObject({
      financing_treatment: { treatment: 'fund', from: '2027-01-01' },
    })
    expect((await ask('charge_invoice')).answer).toMatchObject({
      financing_treatment: { treatment: 'not_stated' },
    })
    expect((await ask('other')).answer).toMatchObject({
      kind: 'other',
      category: null,
      periods: [],
    })
    expect((await ask('charge_invoice')).answer).toMatchObject({
      category: 'charges',
    })
    expect((await ask('charge_notice')).answer).toMatchObject({
      category: 'notice',
    })
    expect((await ask('financial_statement')).answer).toMatchObject({
      category: 'financial_statement',
      periods: [],
      financing_treatment: { treatment: 'income', decided: true },
    })
    expect((await ask('loan_shares_only')).answer).toMatchObject({
      financing_treatment: {
        treatment: 'fund',
        quote: expect.stringContaining('lainaosuuksien') as string,
      },
    })
    expect((await ask('long_paper')).answer).toMatchObject({
      category: 'meeting_invitation',
    })
    // A receipt's scenario is not a charge invoice's.
    await expect(ask('invoice')).rejects.toThrow('charge_invoice')
  })

  test('the capture counts the pages it was asked for, up to the file', async () => {
    const pdfOf = (maxPages: number) => ({
      feature: 'charge_invoice' as const,
      file: { bytes: pdf, contentType: 'application/pdf' as const },
      instructions: '',
      schema: {},
      maxPages,
    })
    const ai = createCaptureAi({ scenario: 'long_paper' })
    capturedReadings.clear()

    expect((await ai.readDocument(pdfOf(12))).pages).toBe(12)
    expect((await ai.readDocument(pdfOf(8))).pages).toBe(8)
    expect(capturedReadings.all().map((r) => r.maxPages)).toEqual([12, 8])
    // A short file, an image and any other answer are one page.
    expect(
      (
        await createCaptureAi({ scenario: 'charge_invoice' }).readDocument(
          pdfOf(12),
        )
      ).pages,
    ).toBe(1)
    expect(
      (
        await ai.readDocument({
          ...pdfOf(12),
          file: { bytes: jpeg, contentType: 'image/jpeg' },
        })
      ).pages,
    ).toBe(1)
  })

  test('a tax question is answered by the capture and its header, and only the capture reads it', async () => {
    capturedQuestions.clear()
    const scripted = scriptedFetch()
    const real = createAi(
      { AI_PROVIDER: 'mistral', MISTRAL_API_KEY: 'k' },
      {
        log: createCaptureLogger().log,
        questionScenario: 'markup',
        fetch: scripted.fetch,
      },
    )
    // The real provider calls Mistral whatever the header says.
    await expect(real?.ask(question())).rejects.toMatchObject({
      failure: 'unavailable',
    })
    expect(scripted.calls.map(({ url }) => url)).toEqual([MISTRAL_CHAT_URL])

    const answer = (scenario?: string) =>
      createAi(
        { AI_PROVIDER: 'capture' },
        { log: createCaptureLogger().log, questionScenario: scenario },
      )
    const asked = async (scenario?: string) => {
      const ai = answer(scenario)
      return [
        (await ai?.ask(question()))?.answer,
        (await ai?.ask(question('tax_help_answer', 'large')))?.answer,
      ]
    }
    expect(await asked()).toEqual([
      picked,
      expect.objectContaining({ answerable: true, quotes: ['K14.3', 'K14.4'] }),
    ])
    expect((await asked('not_found'))[1]).toMatchObject({ answerable: false })
    expect((await asked('outside'))[0]).toMatchObject({ aihe: 'rajattu' })
    expect((await asked('not_tax'))[0]).toMatchObject({ aihe: 'muu' })
    expect(JSON.stringify((await asked('markup'))[1])).toContain(
      '<b>kerralla</b>',
    )
    expect(capturedQuestions.last()).toMatchObject({
      feature: 'tax_help_answer',
      model: 'large',
      input: 'Voinko vähentää 900 euron jääkaapin kerralla?',
      maxTokens: 300,
      timeoutMs: 10_000,
    })
    // A cut-off answer fails the second call only; `fail` fails the first.
    const cut = answer('cut_off')
    await expect(cut?.ask(question())).resolves.toBeDefined()
    await expect(
      cut?.ask(question('tax_help_answer', 'large')),
    ).rejects.toMatchObject({ failure: 'unavailable' })
    await expect(answer('fail')?.ask(question())).rejects.toMatchObject({
      failure: 'unavailable',
    })
    await expect(answer('nonsense')?.ask(question())).rejects.toThrow(
      'Unknown x-test-question "nonsense"',
    )
  })

  test('the capture answers slowly when asked', async () => {
    const waited: number[] = []
    const ai = createCaptureAi({
      scenario: 'slow',
      sleep: (ms) => {
        waited.push(ms)
        return Promise.resolve()
      },
    })

    await ai.readDocument(request())

    expect(waited).toEqual([1500])
  })
})

describe('When the AI provider fails', () => {
  const failing = (status: number) => mistral(new Response('{}', { status }))

  test('A slow provider times out', async () => {
    const logged = createCaptureLogger()
    const ai = createMistralAi({
      apiKey: 'test-key',
      log: logged.log,
      timeoutMs: 20,
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as Error)
          })
        }),
    })

    await expect(ai.readDocument(request())).rejects.toMatchObject({
      failure: 'unavailable',
    })
    expect(logged.lines.at(-1)).toMatchObject({
      event: 'ai.call_failed',
      level: 'warn',
      failure: 'unavailable',
    })
  })

  test("A tax question's answer times out", async () => {
    const logged = createCaptureLogger()
    const ai = createMistralAi({
      apiKey: 'test-key',
      log: logged.log,
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as Error)
          })
        }),
    })

    await expect(
      ai.ask({ ...question('tax_help_answer', 'large'), timeoutMs: 20 }),
    ).rejects.toMatchObject({ failure: 'unavailable' })
    expect(logged.lines.at(-1)).toMatchObject({
      event: 'ai.call_failed',
      level: 'warn',
      feature: 'tax_help_answer',
      model: 'mistral-large-4-0',
      failure: 'unavailable',
    })
  })

  test.each([
    [401, 'unauthorized', 'error'],
    [402, 'quota', 'error'],
    [429, 'rate_limited', 'warn'],
    [503, 'unavailable', 'warn'],
  ] as const)(
    'a question answered with %i is %s and logged at %s',
    async (status, failure, level) => {
      const { ai, lines } = mistral(new Response('{}', { status }))

      await expect(ai.ask(question())).rejects.toMatchObject({ failure })
      expect(lines.at(-1)).toMatchObject({
        event: 'ai.call_failed',
        level,
        failure,
      })
    },
  )

  test('A housing company paper waits longer', async () => {
    const logged = createCaptureLogger()
    const ai = createMistralAi({
      apiKey: 'test-key',
      log: logged.log,
      timeoutMs: 20,
      fetch: async () => {
        await new Promise((resolve) => setTimeout(resolve, 80))
        return ocrAnswer(12)
      },
    })

    const reading = await ai.readDocument({
      ...request(undefined, 12),
      feature: 'charge_invoice',
      timeoutMs: 2000,
    })

    expect(reading.pages).toBe(12)
    expect(logged.lines.at(-1)).toMatchObject({ event: 'ai.call_succeeded' })
  })

  test('A housing company paper times out after 45 seconds', async () => {
    const logged = createCaptureLogger()
    const ai = createMistralAi({
      apiKey: 'test-key',
      log: logged.log,
      timeoutMs: 5000,
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as Error)
          })
        }),
    })

    // The request's own limit, shortened from the feature's 45 s so the test
    // needn't wait; what the feature sends is checked in its own tests.
    await expect(
      ai.readDocument({
        ...request(undefined, 12),
        feature: 'charge_invoice',
        timeoutMs: 20,
      }),
    ).rejects.toMatchObject({ failure: 'unavailable' })
    expect(logged.lines.at(-1)).toMatchObject({
      event: 'ai.call_failed',
      level: 'warn',
      failure: 'unavailable',
    })
  })

  test('A key the provider refuses is an error', async () => {
    const { ai, lines } = failing(401)

    await expect(ai.readDocument(request())).rejects.toMatchObject({
      failure: 'unauthorized',
    })
    expect(lines.at(-1)).toMatchObject({
      event: 'ai.call_failed',
      level: 'error',
      failure: 'unauthorized',
    })
  })

  test('Used-up credits are an error', async () => {
    const { ai, lines } = failing(402)

    await expect(ai.readDocument(request())).rejects.toMatchObject({
      failure: 'quota',
    })
    expect(lines.at(-1)).toMatchObject({
      event: 'ai.call_failed',
      level: 'error',
      failure: 'quota',
    })
  })

  test("A file the provider can't read is a warning", async () => {
    const { ai, lines } = failing(422)

    await expect(ai.readDocument(request())).rejects.toMatchObject({
      failure: 'rejected',
    })
    expect(lines.at(-1)).toMatchObject({
      event: 'ai.call_failed',
      level: 'warn',
      failure: 'rejected',
    })
  })

  test.each([
    [400, 'rejected'],
    [403, 'unauthorized'],
    [429, 'rate_limited'],
    [500, 'unavailable'],
    [503, 'unavailable'],
  ])('a status %i is %s and is not retried', async (status, failure) => {
    const { ai, calls } = failing(status)

    await expect(ai.readDocument(request())).rejects.toMatchObject({ failure })
    expect(calls).toHaveLength(1)
  })

  test('no connection is unavailable', async () => {
    const { ai } = mistral(new TypeError('fetch failed'))

    await expect(ai.readDocument(request())).rejects.toBeInstanceOf(AiError)
  })

  test.each([
    ['a body that is not JSON', new Response('<html>')],
    [
      'an annotation that is not JSON',
      new Response(JSON.stringify({ document_annotation: 'not json' })),
    ],
    ['a body of the wrong shape', new Response('[]')],
  ])('%s is unavailable', async (_name, answer) => {
    const { ai, lines } = mistral(answer)

    await expect(ai.readDocument(request())).rejects.toMatchObject({
      failure: 'unavailable',
    })
    expect(lines.at(-1)).toMatchObject({ event: 'ai.call_failed' })
  })
})

describe('What AI calls log', () => {
  beforeEach(() => {
    capturedReadings.clear()
  })

  test('A reading logs no content', async () => {
    const { ai, lines } = mistral(ocrAnswer())

    await ai.readDocument(request())

    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({
      event: 'ai.call_succeeded',
      level: 'info',
      feature: 'receipt',
      model: 'mistral-ocr-4-1',
      pages: 1,
    })
    expect(typeof lines[0]?.durationMs).toBe('number')
    const text = JSON.stringify(lines)
    for (const content of ['64.15', '6415', '2026-11-14', 'Rauta-Esimerkki']) {
      expect(text).not.toContain(content)
    }
    expect(text).not.toContain('test-key')
  })

  test("A tax question's calls log their tokens", async () => {
    const { ai, lines } = mistral(
      chatAnswer(JSON.stringify(picked), 'stop', {
        prompt_tokens: 1200,
        completion_tokens: 30,
      }),
      chatAnswer(
        JSON.stringify({
          answerable: true,
          quotes: ['K14.3'],
          answer: 'Voit vähentää jääkaapin kerralla.',
        }),
        'stop',
        { prompt_tokens: 8800, completion_tokens: 120 },
      ),
    )

    await ai.ask(question())
    await ai.ask(question('tax_help_answer', 'large'))

    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatchObject({
      event: 'ai.call_succeeded',
      level: 'info',
      feature: 'tax_help_sections',
      model: 'mistral-small-2603',
      tokensIn: 1200,
      tokensOut: 30,
    })
    expect(lines[1]).toMatchObject({
      feature: 'tax_help_answer',
      tokensIn: 8800,
      tokensOut: 120,
    })
    expect(typeof lines[1]?.durationMs).toBe('number')
    const text = JSON.stringify(lines)
    for (const content of ['jääkaap', '900', 'K14', 'vähentää']) {
      expect(text).not.toContain(content)
    }
    expect(text).not.toContain('test-key')
  })

  test('a failure logs no content either', async () => {
    const { ai, lines } = mistral(
      new Response('{"echo":"Rauta-Esimerkki 64.15"}', { status: 422 }),
    )

    await expect(ai.readDocument(request())).rejects.toThrow()

    const text = JSON.stringify(lines)
    expect(text).not.toContain('Rauta-Esimerkki')
    expect(text).not.toContain('test-key')
  })
})
