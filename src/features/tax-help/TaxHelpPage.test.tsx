import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { AskResult } from './result'
import { TaxHelpPage } from './TaxHelpPage'
import type { TaxHelpView } from './view.server'

// jsdom's browser language is English, so the page is in English.
const askTaxQuestion =
  vi.fn<(input: { data: { question: string } }) => Promise<AskResult>>()
vi.mock('./functions', () => ({
  askTaxQuestion: (input: { data: { question: string } }) =>
    askTaxQuestion(input),
}))
vi.mock('#/lib/client-log', () => ({
  clientLog: { info: vi.fn(), error: vi.fn() },
}))
// The router's link needs a router; the back link is checked by its target.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  createLink:
    () =>
    (props: { children: ReactNode; to: string }): ReactNode => (
      <a href={props.to}>{props.children}</a>
    ),
}))

const view: TaxHelpView = {
  plus: true,
  documents: [
    {
      id: 'rental-income',
      name: 'Vuokratulojen verotus',
      url: 'https://vero.test/a',
    },
  ],
  guidanceUrl: 'https://vero.test/a',
  readOn: '2026-12-26',
  sections: {},
}

const QUESTION = 'Voinko vähentää 900 euron jääkaapin kerralla?'

const quote = (id: string, text: string) => ({
  id,
  text,
  heading: '3.5 Kalusteet ja kodinkoneet',
  document: 'Vuokratulojen verotus',
  url: 'https://vero.test/a#3.5',
})

async function ask() {
  const user = userEvent.setup()
  render(<TaxHelpPage view={view} />)
  await user.type(
    screen.getByRole('textbox', { name: 'Ask in your own words' }),
    QUESTION,
  )
  await user.click(screen.getByRole('button', { name: 'Ask' }))
}

beforeEach(() => {
  askTaxQuestion.mockReset()
})

describe('What an answer shows', () => {
  test('Markup in an answer is plain text', async () => {
    askTaxQuestion.mockResolvedValue({
      ok: true,
      outcome: 'answered',
      answer: '**Kyllä**, <b>kerralla</b> <img src=x onerror=alert(1)>',
      quotes: [quote('K14.3', 'Kalusteet voi vähentää.')],
    })

    await ask()

    const card = await screen.findByRole('region', { name: 'Answer' })
    expect(card).toHaveTextContent(
      '**Kyllä**, <b>kerralla</b> <img src=x onerror=alert(1)>',
    )
    expect(card.querySelector('b, strong, img')).toBeNull()
  })

  test('The focus moves to the answer', async () => {
    askTaxQuestion.mockResolvedValue({
      ok: true,
      outcome: 'answered',
      answer: 'Kyllä.',
      quotes: [quote('K14.3', 'Kalusteet voi vähentää.')],
    })

    await ask()

    const card = await screen.findByRole('region', { name: 'Answer' })
    await waitFor(() => {
      expect(
        within(card).getByRole('heading', { name: 'Answer' }),
      ).toHaveFocus()
    })
  })

  test('Sections that share an address keep their own headings', async () => {
    const url = 'https://www.vero.fi/alihintaan/'
    askTaxQuestion.mockResolvedValue({
      ok: true,
      outcome: 'answered',
      answer: 'Kyllä.',
      quotes: [
        { ...quote('K51.1', 'Yksi.'), heading: 'Käypä vuokra', url },
        { ...quote('K52.1', 'Kaksi.'), heading: 'Mitä et voi vähentää', url },
      ],
    })

    await ask()

    const card = await screen.findByRole('region', { name: 'Answer' })
    expect(
      within(card).getByRole('link', { name: /Käypä vuokra/ }),
    ).toBeVisible()
    expect(
      within(card).getByRole('link', { name: /Mitä et voi vähentää/ }),
    ).toBeVisible()
  })

  test('The quotes are marked as Finnish, with one link a section', async () => {
    askTaxQuestion.mockResolvedValue({
      ok: true,
      outcome: 'answered',
      answer: 'Kyllä.',
      quotes: [quote('K14.3', 'Ensimmäinen.'), quote('K14.4', 'Toinen.')],
    })

    await ask()

    const card = await screen.findByRole('region', { name: 'Answer' })
    const quotes = card.querySelectorAll('blockquote')
    expect([...quotes].map((each) => each.lang)).toEqual(['fi', 'fi'])
    expect(
      within(card).getAllByRole('link', {
        name: '3.5 Kalusteet ja kodinkoneet (vero.fi)',
      }),
    ).toHaveLength(1)
    expect(
      within(card).getByText(
        "The quotes are from the guidance's Finnish text.",
      ),
    ).toBeInTheDocument()
  })
})

describe('When there is no answer', () => {
  test.each([
    ['not_found', 'No answer was found in the guidance'],
    [
      'outside',
      'Kotivalo answers only questions on letting a flat in a housing company',
    ],
    ['not_tax', "Your question isn't about the taxation of rental income"],
  ] as const)(
    '%s has a title, a link and no quotes',
    async (outcome, title) => {
      askTaxQuestion.mockResolvedValue({ ok: true, outcome })

      await ask()

      const card = await screen.findByRole('region', { name: 'Answer' })
      expect(
        within(card).getByRole('heading', { name: title }),
      ).toBeInTheDocument()
      expect(card.querySelector('blockquote')).toBeNull()
      expect(
        within(card).getByRole('link', {
          name: "Read the Tax Administration's guidance",
        }),
      ).toHaveAttribute('href', 'https://vero.test/a')
    },
  )
})

describe('The tax help page', () => {
  test('The question stays in the field when the answer fails', async () => {
    askTaxQuestion.mockResolvedValue({
      ok: false,
      reason: 'tax_help_unavailable',
    })

    await ask()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "The question couldn't be answered now",
    )
    expect(
      screen.getByRole('textbox', { name: 'Ask in your own words' }),
    ).toHaveValue(QUESTION)
  })

  test('Without Plus there is no form', () => {
    render(<TaxHelpPage view={{ ...view, plus: false }} />)

    expect(
      screen.queryByRole('textbox', { name: 'Ask in your own words' }),
    ).toBeNull()
    expect(
      screen.getByText(/Asking your own questions comes with Kotivalo Plus/),
    ).toBeInTheDocument()
  })
})

describe('A refused change leads to a free account', () => {
  test('Asking a tax question in the demo', async () => {
    askTaxQuestion.mockRejectedValue(
      new Response(null, {
        status: 403,
        headers: { 'x-demo-refused': 'ai' },
      }),
    )

    await ask()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The demo sends nothing to AI',
    )
    expect(
      screen.getByRole('textbox', { name: 'Ask in your own words' }),
    ).toHaveValue(QUESTION)
  })
})
