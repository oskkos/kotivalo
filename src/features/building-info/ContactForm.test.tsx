import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { BuildingContact } from './building-info.repository.server'
import { ContactForm } from './ContactForm'

// jsdom's browser language is English, so the form is in English.
const addBuildingContact = vi.hoisted(() => vi.fn())
const updateBuildingContact = vi.hoisted(() => vi.fn())
const removeBuildingContact = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({
  addBuildingContact,
  updateBuildingContact,
  removeBuildingContact,
}))

const talohuolto: BuildingContact = {
  id: 'contact-1',
  kind: 'maintenance',
  name: 'Tampereen Talohuolto',
  phone: '03 123 4567',
  onCallPhone: '0400 123 456',
  email: null,
  websiteUrl: null,
  faultReportUrl: null,
  createdAt: new Date(0),
}

function setup(editing?: BuildingContact) {
  const onDone = vi.fn()
  const onClose = vi.fn()
  render(
    <ContactForm
      propertyId="flat"
      editing={editing}
      onClose={onClose}
      onDone={onDone}
    />,
  )
  return { user: userEvent.setup(), onDone, onClose }
}

const field = (name: string) => screen.queryByRole('textbox', { name })
const input = (name: string) => screen.getByRole('textbox', { name })

beforeEach(() => {
  addBuildingContact.mockReset()
  updateBuildingContact.mockReset()
  removeBuildingContact.mockReset()
})

describe('Adding a building contact', () => {
  test('The form shows the fields of the kind', async () => {
    const { user } = setup()
    // None is chosen at first: no details are asked yet.
    expect(field('Name')).toBeNull()

    await user.click(
      screen.getByRole('button', { name: 'Maintenance company' }),
    )
    expect(field('On-call number')).not.toBeNull()
    expect(field('Link to the fault report form')).not.toBeNull()

    await user.click(screen.getByRole('button', { name: 'Property manager' }))
    expect(field('On-call number')).toBeNull()
    expect(field('Link to the fault report form')).not.toBeNull()

    await user.click(screen.getByRole('button', { name: 'Other' }))
    expect(field('On-call number')).toBeNull()
    expect(field('Link to the fault report form')).toBeNull()
    expect(field('Phone number')).not.toBeNull()
  })

  test('A contact without a way to reach it is not saved', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Property manager' }))
    await user.type(input('Name'), 'Maija Virtanen')
    await user.click(screen.getByRole('button', { name: 'Save contact' }))

    expect(
      await screen.findByText(
        'Enter a phone number, an email address or a link.',
      ),
    ).toBeInTheDocument()
    expect(addBuildingContact).not.toHaveBeenCalled()
  })

  test('Another contact needs a name', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Other' }))
    await user.type(input('Phone number'), '03 123 4567')
    await user.click(screen.getByRole('button', { name: 'Save contact' }))

    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(addBuildingContact).not.toHaveBeenCalled()
  })

  test('No kind chosen is not saved', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Save contact' }))
    expect(
      await screen.findByText('Choose the kind of contact.'),
    ).toBeInTheDocument()
    expect(addBuildingContact).not.toHaveBeenCalled()
  })

  test('A phone number with text is not saved', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Maintenance company' }),
    )
    await user.type(input('Phone number'), '0400 iltaisin')
    await user.click(screen.getByRole('button', { name: 'Save contact' }))
    expect(
      await screen.findByText(/Check the phone number/),
    ).toBeInTheDocument()
    expect(addBuildingContact).not.toHaveBeenCalled()
  })

  test('Adding the maintenance company', async () => {
    addBuildingContact.mockResolvedValue({ ok: true, id: 'new' })
    const { user, onDone } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Maintenance company' }),
    )
    await user.type(input('Name'), 'Tampereen Talohuolto')
    await user.type(input('Phone number'), '03 123 4567')
    await user.click(screen.getByRole('button', { name: 'Save contact' }))

    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    expect(addBuildingContact.mock.calls).toEqual([
      [
        {
          data: {
            propertyId: 'flat',
            kind: 'maintenance',
            name: 'Tampereen Talohuolto',
            phone: '03 123 4567',
            onCallPhone: '',
            email: '',
            websiteUrl: '',
            faultReportUrl: '',
          },
        },
      ],
    ])
  })

  test('The eleventh contact is refused', async () => {
    addBuildingContact.mockResolvedValue({
      ok: false,
      reason: 'building_contact_limit',
    })
    const { user, onDone } = setup()
    await user.click(screen.getByRole('button', { name: 'Other' }))
    await user.type(input('Name'), 'Lukkoapu')
    await user.type(input('Phone number'), '03 123 4567')
    await user.click(screen.getByRole('button', { name: 'Save contact' }))
    expect(
      await screen.findByText('There are already ten contacts'),
    ).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('Changing and removing a building contact', () => {
  test('The form opens with the current details', () => {
    setup(talohuolto)
    expect(field('Name')).toHaveValue('Tampereen Talohuolto')
    expect(field('On-call number')).toHaveValue('0400 123 456')
    expect(
      screen.getByRole('button', { name: 'Maintenance company' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('Removing a contact', async () => {
    removeBuildingContact.mockResolvedValue({ ok: true })
    const { user, onDone } = setup(talohuolto)
    await user.click(screen.getByRole('button', { name: 'Delete contact' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    expect(removeBuildingContact).toHaveBeenCalledWith({
      data: { propertyId: 'flat', contactId: 'contact-1' },
    })
  })

  test('Not confirming keeps the contact', async () => {
    const { user, onDone } = setup(talohuolto)
    await user.click(screen.getByRole('button', { name: 'Delete contact' }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(removeBuildingContact).not.toHaveBeenCalled()
    expect(onDone).not.toHaveBeenCalled()
    expect(field('Name')).toHaveValue('Tampereen Talohuolto')
  })
})
