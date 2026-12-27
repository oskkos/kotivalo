import { describe, expect, test } from 'vitest'
import { linkHost, parseLink } from './link'
import { sortContacts } from './order'
import { parsePhone, telHref } from './phone'
import {
  addContactInput,
  MAX_NOTE_LENGTH,
  saveNotesInput,
  updateContactInput,
} from './schemas'

const flat = { propertyId: 'flat-1' }

const maintenance = {
  ...flat,
  kind: 'maintenance',
  name: 'Tampereen Talohuolto',
  phone: '03 123 4567',
  onCallPhone: '0400 123 456',
}

/** The reason codes of the input's issues, by field. */
function reasons(input: Record<string, unknown>) {
  const result = addContactInput.safeParse(input)
  return result.success
    ? {}
    : Object.fromEntries(
        result.error.issues.map((issue) => [
          String(issue.path[0]),
          issue.message,
        ]),
      )
}

describe('Adding a building contact', () => {
  test('Adding the maintenance company', () => {
    expect(addContactInput.parse(maintenance)).toEqual({
      ...flat,
      kind: 'maintenance',
      name: 'Tampereen Talohuolto',
      phone: '03 123 4567',
      onCallPhone: '0400 123 456',
      email: null,
      websiteUrl: null,
      faultReportUrl: null,
    })
  })

  test('A detail of another kind is not stored', () => {
    const saved = addContactInput.parse({
      ...flat,
      kind: 'property_manager',
      phone: '03 765 4321',
      onCallPhone: '0400 123 456',
    })
    expect(saved.phone).toBe('03 765 4321')
    expect(saved.onCallPhone).toBeNull()
    // The other kind has no fault report link either.
    const other = addContactInput.parse({
      ...flat,
      kind: 'other',
      name: 'Lukkoapu',
      phone: '03 765 4321',
      faultReportUrl: 'https://viat.example.fi/uusi',
    })
    expect(other.faultReportUrl).toBeNull()
  })

  test('A contact without a way to reach it is not saved', () => {
    expect(
      reasons({ ...flat, kind: 'property_manager', name: 'Maija Virtanen' }),
    ).toEqual({ phone: 'contact_detail_required' })
    // A detail of another kind is no way to reach it.
    expect(
      reasons({ ...flat, kind: 'property_manager', onCallPhone: '112' }),
    ).toEqual({ phone: 'contact_detail_required' })
  })

  test('Another contact needs a name', () => {
    expect(reasons({ ...flat, kind: 'other', phone: '03 123 4567' })).toEqual({
      name: 'contact_name_required',
    })
    expect(
      reasons({ ...flat, kind: 'other', name: '  ', phone: '112' }),
    ).toEqual({ name: 'contact_name_required' })
  })

  test('The kind is required', () => {
    expect(reasons({ ...flat, kind: '', phone: '03 123 4567' })).toEqual({
      kind: 'contact_kind_required',
    })
    expect(reasons({ ...flat, kind: 'owner', phone: '03 123 4567' })).toEqual({
      kind: 'contact_kind_required',
    })
  })

  test('A phone number with text is not saved', () => {
    for (const phone of [
      '0400 123 456 iltaisin',
      '12',
      '1+23456',
      '03\n123 4567',
      '03\t123 4567',
    ]) {
      expect(reasons({ ...maintenance, phone })).toEqual({
        phone: 'phone_invalid',
      })
    }
    expect(reasons({ ...maintenance, onCallPhone: 'abc' })).toEqual({
      onCallPhone: 'phone_invalid',
    })
  })

  test('the non-breaking spaces of a copied phone number become spaces', () => {
    expect(
      addContactInput.parse({ ...maintenance, phone: '03\u00a0123\u00a04567' })
        .phone,
    ).toBe('03 123 4567')
  })

  test('A link without https', () => {
    const saved = addContactInput.parse({
      ...flat,
      kind: 'property_manager',
      websiteUrl: 'isannointi.example.fi/asukas',
    })
    expect(saved.websiteUrl).toBe('https://isannointi.example.fi/asukas')
  })

  test('A link that is not a web address is not saved', () => {
    for (const websiteUrl of [
      'javascript:alert(1)',
      'ftp://example.fi',
      'https://user:pass@example.fi',
      'portaali',
    ]) {
      expect(
        reasons({ ...flat, kind: 'property_manager', websiteUrl }),
      ).toEqual({ websiteUrl: 'link_invalid' })
    }
  })

  test('The limits of the details', () => {
    expect(reasons({ ...maintenance, name: 'x'.repeat(101) })).toEqual({
      name: 'text_too_long',
    })
    expect(
      addContactInput.parse({ ...maintenance, name: 'x'.repeat(100) }).name,
    ).toHaveLength(100)
    expect(reasons({ ...maintenance, email: 'ei-osoite' })).toEqual({
      email: 'email_invalid',
    })
    expect(
      reasons({ ...maintenance, email: `${'a'.repeat(250)}@example.fi` }),
    ).toEqual({ email: 'email_invalid' })
    expect(
      reasons({
        ...maintenance,
        websiteUrl: `https://example.fi/${'a'.repeat(500)}`,
      }),
    ).toEqual({ websiteUrl: 'link_invalid' })
  })

  test('Spaces are dropped and an empty field is missing', () => {
    const saved = addContactInput.parse({
      ...maintenance,
      name: '  Tampereen Talohuolto ',
      email: '   ',
      websiteUrl: '',
    })
    expect(saved.name).toBe('Tampereen Talohuolto')
    expect(saved.email).toBeNull()
    expect(saved.websiteUrl).toBeNull()
  })

  test('A change takes the same checks', () => {
    expect(
      updateContactInput.safeParse({
        ...maintenance,
        contactId: 'contact-1',
        phone: '12',
      }).success,
    ).toBe(false)
  })

  test('The emergency number 112 is a phone number', () => {
    expect(
      addContactInput.parse({
        ...flat,
        kind: 'other',
        name: 'Hätä',
        phone: '112',
      }).phone,
    ).toBe('112')
    expect(parsePhone('112')).toBe('112')
  })
})

describe('A phone number of a building contact', () => {
  test('The digits and characters of a number', () => {
    expect(parsePhone(' +358 40 123 4567 ')).toBe('+358 40 123 4567')
    expect(parsePhone('(03) 123-4567')).toBe('(03) 123-4567')
    expect(parsePhone('1'.repeat(20))).toBeDefined()
    expect(parsePhone('1'.repeat(21))).toBeUndefined()
    expect(parsePhone(`${'1 '.repeat(15)}1`)).toBeUndefined()
    expect(parsePhone('')).toBeUndefined()
  })

  test('The address that calls a number', () => {
    expect(telHref('0400 123 456')).toBe('tel:0400123456')
    expect(telHref('+358 40 123 4567')).toBe('tel:+358401234567')
    expect(telHref('(03) 123-4567')).toBe('tel:031234567')
  })
})

describe('A link of a building contact', () => {
  test('Only web addresses are stored', () => {
    expect(parseLink('https://viat.example.fi/uusi')).toBe(
      'https://viat.example.fi/uusi',
    )
    expect(parseLink('HTTP://Example.fi')).toBe('http://example.fi/')
    expect(parseLink('example.fi:8080')).toBeUndefined()
    expect(parseLink('https://example.fi:8080/x')).toBe(
      'https://example.fi:8080/x',
    )
    expect(parseLink('data:text/html,<b>x</b>')).toBeUndefined()
    expect(parseLink('https://localhost')).toBeUndefined()
    expect(parseLink('')).toBeUndefined()
  })

  test('The host a link leads to', () => {
    expect(linkHost('https://portaali.example.fi/asukas')).toBe(
      'portaali.example.fi',
    )
  })
})

describe('Notes about the building', () => {
  const notes = { ...flat, sauna: '', laundry: '', waste: '', parking: '' }

  test('Writing notes', () => {
    expect(
      saveNotesInput.parse({
        ...notes,
        sauna: ' Vuoro lauantaisin klo 18\r\nVaraus ilmoitustaululla ',
        parking: 'Paikka 14',
      }),
    ).toEqual({
      ...flat,
      sauna: 'Vuoro lauantaisin klo 18\nVaraus ilmoitustaululla',
      laundry: null,
      waste: null,
      parking: 'Paikka 14',
      other: null,
    })
  })

  test('a line break counts as one character of a note', () => {
    const half = 'x'.repeat(MAX_NOTE_LENGTH / 2 - 1)
    expect(
      saveNotesInput.parse({ ...notes, waste: `${half}\r\n${half}x` }).waste,
    ).toBe(`${half}\n${half}x`)
  })

  test('A note that is too long is not saved', () => {
    const result = saveNotesInput.safeParse({
      ...notes,
      waste: 'x'.repeat(MAX_NOTE_LENGTH + 1),
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('building_note_too_long')
    expect(result.error?.issues[0]?.path).toEqual(['waste'])
    expect(
      saveNotesInput.safeParse({
        ...notes,
        waste: 'x'.repeat(MAX_NOTE_LENGTH),
      }).success,
    ).toBe(true)
  })
})

describe('The building info on the flat details page', () => {
  test('The order of the contacts', () => {
    const at = (second: number) => new Date(2026, 0, 1, 0, 0, second)
    const added = [
      { id: 'c', kind: 'other' as const, createdAt: at(1), name: 'Lukkoapu' },
      {
        id: 'b',
        kind: 'property_manager' as const,
        createdAt: at(2),
        name: 'Isännöinti Virtanen',
      },
      {
        id: 'a',
        kind: 'maintenance' as const,
        createdAt: at(3),
        name: 'Tampereen Talohuolto',
      },
      { id: 'e', kind: 'other' as const, createdAt: at(4), name: 'Toinen' },
      // The same moment: the id decides.
      { id: 'd', kind: 'other' as const, createdAt: at(4), name: 'Kolmas' },
    ]
    expect(sortContacts(added).map((contact) => contact.name)).toEqual([
      'Tampereen Talohuolto',
      'Isännöinti Virtanen',
      'Lukkoapu',
      'Kolmas',
      'Toinen',
    ])
    // The list given is not changed.
    expect(added[0]?.name).toBe('Lukkoapu')
  })
})
