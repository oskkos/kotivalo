import { useForm } from '@tanstack/react-form'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import type { Reason } from '#/lib/reasons'
import { MonthField } from './MonthField'

const schema = z.object({
  month: z.string().min(1, { error: 'month_exception_no_amount' }),
})

function MonthForm(props: {
  initial?: string
  reason?: Reason
  onSubmit?: (month: string) => void
}) {
  const form = useForm({
    defaultValues: { month: props.initial ?? '' },
    validators: { onChange: schema, onSubmit: schema },
    onSubmit: ({ value }) => props.onSubmit?.(value.month),
  })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Field name="month">
        {(field) => (
          <MonthField
            field={field}
            label="Month of the change"
            firstYear={2025}
            currentYear={2026}
            reason={props.reason}
          />
        )}
      </form.Field>
      <button type="submit">Save</button>
    </form>
  )
}

const month = () => screen.getByRole('combobox', { name: 'Month' })
const year = () => screen.getByRole('combobox', { name: 'Year' })

describe('MonthField', () => {
  test('shows the stored month and year', () => {
    render(<MonthForm initial="2026-03" />)
    expect(month()).toHaveDisplayValue('March')
    expect(year()).toHaveDisplayValue('2026')
  })

  test('offers the years from the first to the one after the current', () => {
    render(<MonthForm initial="2026-03" />)
    expect(
      Array.from(year().querySelectorAll('option')).map((o) => o.value),
    ).toEqual(['2025', '2026', '2027'])
  })

  test('keeps a stored year outside the range in the list', () => {
    render(<MonthForm initial="2024-11" />)
    expect(year()).toHaveDisplayValue('2024')
  })

  test('changing the month or the year gives YYYY-MM', async () => {
    const user = userEvent.setup()
    let saved = ''
    render(
      <MonthForm
        initial="2026-03"
        onSubmit={(value) => {
          saved = value
        }}
      />,
    )
    await user.selectOptions(month(), 'December')
    await user.selectOptions(year(), '2027')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(saved).toBe('2027-12')
  })

  test('choosing a month with no value yet uses the current year', async () => {
    const user = userEvent.setup()
    let saved = ''
    render(
      <MonthForm
        onSubmit={(value) => {
          saved = value
        }}
      />,
    )
    await user.selectOptions(month(), 'May')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(saved).toBe('2026-05')
  })

  test('shows the reason under the group after submitting', async () => {
    const user = userEvent.setup()
    render(<MonthForm />)
    expect(screen.queryByText(/has no amount/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText(/has no amount/)).toBeVisible()
    expect(
      screen.getByRole('group', { name: 'Month of the change' }),
    ).toHaveAttribute('aria-describedby')
  })

  test('shows a reason from the server', () => {
    render(<MonthForm initial="2026-03" reason="month_exception_not_found" />)
    expect(screen.getByText(/may already have been removed/)).toBeVisible()
  })
})
