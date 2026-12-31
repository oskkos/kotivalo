import { describe, expect, test } from 'vitest'
import type { ExportData } from './export-data'
import {
  exportFileName,
  exportFiles,
  exportPaths,
  readMe,
  safeName,
} from './export-files'
import { tenantNamed } from '#/test/tenants'

const empty: ExportData = {
  exportedAt: '2026-11-30T21:30:00.000Z',
  account: {
    name: 'Annika',
    email: 'annika@example.com',
    locale: 'fi',
    colorScheme: 'system',
    createdAt: '2025-01-15T10:00:00.000Z',
    termsVersion: null,
    termsAcceptedAt: null,
    whatsNewSeen: null,
    plusSince: null,
    plusEndsAt: null,
    subscription: null,
  },
  pushDevices: [],
  changes: [],
  flats: [],
  ownership: [],
  tenancies: [],
  rents: [],
  occupants: [],
  tenantFees: [],
  rentPayments: [],
  depositReturns: [],
  entries: [],
  charges: [],
  monthExceptions: [],
  treatments: [],
  usageCharges: [],
  documents: [],
  buildingContacts: [],
  buildingNotes: [],
}

const flat = {
  id: 'kuusikuja',
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2,
  floorArea: 485,
  housingCompanyName: null,
  businessId: null,
  apartmentNumber: null,
  role: 'owner' as const,
  archived: false,
}

const entry = (
  receipt: { id: string; filename: string } | null,
  date = '2026-02-01',
) => ({
  propertyId: 'kuusikuja',
  type: 'expense' as const,
  category: 'insurance' as const,
  improvementDeduction: null,
  amount: 18600,
  date,
  note: null,
  receipt: receipt && { ...receipt, contentType: 'application/pdf', size: 10 },
})

const names = (data: ExportData, locale: 'fi' | 'sv' | 'en' = 'fi') =>
  exportFiles(data, locale).map((sheet) => sheet.name)

describe('The export files', () => {
  test('all the spreadsheets are there for a user without flats, with headings only', () => {
    const sheets = exportFiles(empty, 'fi')
    expect(sheets.map((s) => s.name)).toEqual([
      'tili.csv',
      'ilmoituslaitteet.csv',
      'muutokset.csv',
      'asunnot.csv',
      'omistus.csv',
      'vuokrasuhteet.csv',
      'vuokralaiset.csv',
      'vuokrat.csv',
      'asukkaat.csv',
      'maksut-vuokran-lisaksi.csv',
      'vuokranmaksut.csv',
      'vakuuksien-palautukset.csv',
      'kirjaukset.csv',
      'vastikkeet.csv',
      'poikkeavat-kuukaudet.csv',
      'rahoitusvastikkeen-kasittely.csv',
      'kayttomaksut.csv',
      'dokumentit.csv',
      'talon-yhteystiedot.csv',
      'talon-muistiinpanot.csv',
    ])
    const account = sheets[0]?.text ?? ''
    expect(account).toContain('Annika;annika@example.com;fi;')
    expect(account).toContain('2025-01-15')
    for (const sheet of sheets.slice(1)) {
      expect(sheet.text.split('\r\n').filter(Boolean)).toHaveLength(1)
    }
  })

  test('the changes are listed with the time in Finland, the flat and the kind in the language', () => {
    const data: ExportData = {
      ...empty,
      changes: [
        {
          createdAt: '2027-01-15T12:30:00.000Z',
          streetAddress: 'Kuusikuja 3 B 12',
          kind: 'transaction.created',
        },
        {
          createdAt: '2027-07-01T06:05:00.000Z',
          streetAddress: 'Kuusikuja 3 B 12',
          kind: 'a.kind_of_a_later_version',
        },
      ],
    }

    const text = (locale: 'fi' | 'sv' | 'en') =>
      exportFiles(data, locale)
        .find((s) =>
          s.name.startsWith(
            locale === 'fi'
              ? 'muutokset'
              : locale === 'sv'
                ? 'ändringar'
                : 'changes',
          ),
        )
        ?.text.split('\r\n')
        .filter(Boolean)

    expect(text('fi')).toEqual([
      '\ufeffAika;Asunto;Muutos',
      '2027-01-15 14:30;Kuusikuja 3 B 12;Kirjaus lisätty',
      '2027-07-01 09:05;Kuusikuja 3 B 12;a.kind_of_a_later_version',
    ])
    expect(text('sv')?.[1]).toBe(
      '2027-01-15 14:30;Kuusikuja 3 B 12;Registrering tillagd',
    )
    expect(text('en')?.[1]).toBe(
      '2027-01-15 14:30,Kuusikuja 3 B 12,Entry added',
    )
  })

  test('a device with push reminders gives its day and push service only', () => {
    const data: ExportData = {
      ...empty,
      pushDevices: [
        { createdAt: '2027-01-10T08:00:00.000Z', host: 'fcm.googleapis.com' },
      ],
    }

    const sheet = exportFiles(data, 'fi').find(
      (s) => s.name === 'ilmoituslaitteet.csv',
    )

    expect(sheet?.text.split('\r\n').filter(Boolean)).toEqual([
      '\ufeffKäyttöönottopäivä;Ilmoituspalvelu',
      '2027-01-10;fcm.googleapis.com',
    ])
  })

  test('One-off months are included', () => {
    const data: ExportData = {
      ...empty,
      flats: [flat],
      tenancies: [
        {
          id: 't1',
          propertyId: flat.id,
          tenants: [tenantNamed('Aino Koski')],
          contractType: 'open_ended',
          contractMade: '2025-02-12',
          validFrom: '2025-03-01',
          termEnd: null,
          dueDay: 5,
          deposit: null,
          validTo: null,
          noticeGivenBy: null,
          noticeDate: null,
          rentAccountIban: null,
          rentAccountHolder: null,
          reference: null,
          increaseTerms: null,
        },
      ],
      monthExceptions: [
        {
          propertyId: flat.id,
          kind: 'rent',
          tenancyId: 't1',
          name: null,
          month: '2026-12',
          amount: 60000,
          note: 'Remontti',
        },
        {
          propertyId: flat.id,
          kind: 'maintenance',
          tenancyId: null,
          name: null,
          month: '2026-03',
          amount: 0,
          note: null,
        },
        {
          propertyId: flat.id,
          kind: 'financing',
          tenancyId: null,
          name: 'Putkiremontti',
          month: '2026-05',
          amount: 0,
          note: null,
        },
        {
          propertyId: flat.id,
          kind: 'usage_charge',
          tenancyId: null,
          name: 'Telia netti',
          usageKind: 'other',
          month: '2026-06',
          amount: 0,
          note: null,
        },
      ],
    }
    const sheet = exportFiles(data, 'fi').find(
      (s) => s.name === 'poikkeavat-kuukaudet.csv',
    )
    expect(sheet?.text.split('\r\n').filter(Boolean)).toEqual([
      expect.stringContaining(
        'Asunto;Vuokra, vastike tai käyttömaksu;Kuukausi;Summa;Huomautus',
      ),
      'Kuusikuja 3 B 12;Vuokra: Aino Koski;2026-12;600,00;Remontti',
      'Kuusikuja 3 B 12;Hoitovastike;2026-03;0,00;',
      'Kuusikuja 3 B 12;Rahoitusvastike: Putkiremontti;2026-05;0,00;',
      'Kuusikuja 3 B 12;Muu: Telia netti;2026-06;0,00;',
    ])
  })

  test("the building's contacts and notes are included, with the kind and the heading in the language", () => {
    const data: ExportData = {
      ...empty,
      flats: [flat],
      buildingContacts: [
        {
          propertyId: flat.id,
          kind: 'maintenance',
          name: 'Tampereen Talohuolto',
          phone: null,
          onCallPhone: '0400 123 456',
          email: null,
          websiteUrl: null,
          faultReportUrl: null,
        },
        {
          propertyId: flat.id,
          kind: 'other',
          name: null,
          phone: '+358 40 123 4567',
          onCallPhone: null,
          email: null,
          websiteUrl: null,
          faultReportUrl: null,
        },
      ],
      buildingNotes: [
        {
          propertyId: flat.id,
          heading: 'sauna',
          text: 'Vuoro lauantaisin klo 18',
        },
      ],
    }
    const sheets = exportFiles(data, 'fi')
    const lines = (name: string) =>
      (sheets.find((s) => s.name === name)?.text ?? '')
        .split('\r\n')
        .filter(Boolean)
    expect(lines('talon-yhteystiedot.csv').slice(1)).toEqual([
      'Kuusikuja 3 B 12;Huoltoyhtiö;Tampereen Talohuolto;;0400 123 456;;;',
      "Kuusikuja 3 B 12;Muu;;'+358 40 123 4567;;;;",
    ])
    expect(lines('talon-muistiinpanot.csv').slice(1)).toEqual([
      'Kuusikuja 3 B 12;Sauna;Vuoro lauantaisin klo 18',
    ])
  })

  test('Every tenant is in the data export', () => {
    const sheets = exportFiles(
      {
        ...empty,
        flats: [flat],
        tenancies: [
          {
            id: 't1',
            propertyId: flat.id,
            tenants: [
              {
                firstName: 'Aino',
                lastName: 'Koski',
                phone: '040 123 4567',
                email: null,
              },
              {
                firstName: 'Mikko',
                lastName: 'Lehtinen',
                phone: null,
                email: 'mikko@example.com',
              },
            ],
            contractType: 'open_ended',
            contractMade: '2025-02-12',
            validFrom: '2025-03-01',
            termEnd: null,
            dueDay: 5,
            deposit: null,
            validTo: null,
            noticeGivenBy: null,
            noticeDate: null,
            rentAccountIban: null,
            rentAccountHolder: null,
            reference: null,
            increaseTerms: null,
          },
        ],
      },
      'fi',
    )
    const text = (name: string) =>
      sheets.find((s) => s.name === name)?.text ?? ''
    const tenants = text('vuokralaiset.csv')
      .replace('\ufeff', '')
      .split('\r\n')
      .filter(Boolean)
    expect(tenants).toEqual([
      'Asunto;Alkaa;Etunimi;Sukunimi;Puhelin;Sähköposti',
      'Kuusikuja 3 B 12;2025-03-01;Aino;Koski;040 123 4567;',
      'Kuusikuja 3 B 12;2025-03-01;Mikko;Lehtinen;;mikko@example.com',
    ])
    const tenancies = text('vuokrasuhteet.csv')
    expect(tenancies).toContain('Aino Koski ja Mikko Lehtinen')
    expect(tenancies).not.toContain('040 123 4567')
    expect(tenancies).not.toContain('mikko@example.com')
  })

  test("a tenancy's rent account and reference are columns of its row", () => {
    const base = {
      id: 't1',
      propertyId: flat.id,
      tenants: [tenantNamed('Aino Koski')],
      contractType: 'open_ended' as const,
      contractMade: '2025-02-12',
      validFrom: '2025-03-01',
      termEnd: null,
      dueDay: 5,
      deposit: null,
      validTo: null,
      noticeGivenBy: null,
      noticeDate: null,
      rentAccountIban: 'FI2112345600000785',
      rentAccountHolder: 'Annika Laine',
      reference: '482039152',
      increaseTerms: null,
    }
    const sheets = exportFiles(
      {
        ...empty,
        flats: [flat],
        tenancies: [
          base,
          {
            ...base,
            id: 't2',
            rentAccountIban: null,
            rentAccountHolder: null,
            reference: null,
          },
        ],
      },
      'fi',
    )
    const rows = (
      sheets.find((s) => s.name === 'vuokrasuhteet.csv')?.text ?? ''
    )
      .split('\r\n')
      .filter(Boolean)

    expect(rows[0]).toContain(
      'Saajan tilinumero (IBAN);Saajan nimi;Viitenumero',
    )
    expect(rows[1]).toContain(';FI2112345600000785;Annika Laine;482039152')
    expect(rows[2]?.endsWith(';;;')).toBe(true)
  })

  test('the names follow the language', () => {
    expect(names(empty, 'en')[0]).toBe('account.csv')
    expect(names(empty, 'sv')[0]).toBe('konto.csv')
  })

  test('the zip is named by the day in Finland', () => {
    expect(exportFileName(empty)).toBe('kotivalo-2026-11-30.zip')
    expect(
      exportFileName({ ...empty, exportedAt: '2026-11-30T22:30:00.000Z' }),
    ).toBe('kotivalo-2026-12-01.zip')
  })

  test('an entry row has the flat, date, category, amount and receipt path', () => {
    const data = {
      ...empty,
      flats: [flat],
      entries: [entry({ id: 'r1', filename: 'vakuutus.pdf' })],
    }
    const entries = exportFiles(data, 'fi').find(
      (s) => s.name === 'kirjaukset.csv',
    )
    expect(entries?.text).toContain(
      'Kuusikuja 3 B 12;2026-02-01;Meno;Vakuutus;;186,00;;kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf',
    )
  })

  test("a grant's end and an earlier subscription's end have their own columns", () => {
    const account = {
      ...empty.account,
      plusSince: '2027-01-11T12:00:00.000Z',
      subscription: {
        interval: 'month' as const,
        amount: 490,
        startedOn: '2026-11-01',
        renewsOn: null,
        endsOn: '2026-12-01',
      },
    }
    const row = (plusEndsAt: string | null) =>
      exportFiles({ ...empty, account: { ...account, plusEndsAt } }, 'fi').find(
        (s) => s.name === 'tili.csv',
      )?.text ?? ''
    expect(row('2027-02-10T22:30:00.000Z')).toContain(
      ';2027-01-11;2027-02-11;Kuukausi;4,90;2026-11-01;;2026-12-01',
    )
    expect(row(null)).toContain(
      ';2027-01-11;;Kuukausi;4,90;2026-11-01;;2026-12-01',
    )
  })

  test("an improvement's row has its deduction choice in the user's language", () => {
    const data = {
      ...empty,
      flats: [flat],
      entries: [
        {
          ...entry(null),
          category: 'improvement' as const,
          improvementDeduction: 'ten_year' as const,
          amount: 1200000,
        },
        {
          ...entry(null, '2026-03-01'),
          category: 'improvement' as const,
          improvementDeduction: 'acquisition_cost' as const,
          amount: 50000,
        },
      ],
    }
    const text = (locale: 'fi' | 'en') =>
      exportFiles(data, locale).find((s) =>
        s.name.startsWith(locale === 'fi' ? 'kirjaukset' : 'entries'),
      )?.text ?? ''
    expect(text('fi')).toContain('Kategoria;Vähennystapa;')
    expect(text('fi')).toContain(
      'Kuusikuja 3 B 12;2026-02-01;Meno;Perusparannus;Tasapoisto 10 vuoden aikana;12000,00;;',
    )
    expect(text('fi')).toContain(';Perusparannus;Hankintamenoon;500,00;;')
    expect(text('en')).toContain(
      ',Improvement,Straight-line depreciation over 10 years,12000.00,',
    )
  })

  test('an archived flat and a former one are marked, and the owners are named', () => {
    const data: ExportData = {
      ...empty,
      flats: [
        { ...flat, archived: true },
        { ...flat, id: 'm', streetAddress: 'Mäntytie 2 C 31', role: 'former' },
      ],
      ownership: [
        {
          propertyId: 'm',
          owner: 'Annika',
          share: 10000,
          validFrom: '2024-01-01',
          validTo: '2025-06-30',
          reason: null,
        },
      ],
    }
    const sheets = exportFiles(data, 'fi')
    const flats = sheets.find((s) => s.name === 'asunnot.csv')?.text ?? ''
    expect(flats).toContain('Omistaja;Kyllä')
    expect(flats).toContain('Mäntytie 2 C 31')
    expect(flats).toContain('Entinen omistaja;Ei')
    const ownership = sheets.find((s) => s.name === 'omistus.csv')?.text ?? ''
    expect(ownership).toContain(
      'Mäntytie 2 C 31;Annika;100;2024-01-01;2025-06-30',
    )
  })

  test("a member's recording rights are in the role", () => {
    const data: ExportData = {
      ...empty,
      flats: [{ ...flat, role: 'member_recording' }],
    }
    const fi = exportFiles(data, 'fi').find((s) => s.name === 'asunnot.csv')
    const en = exportFiles(data, 'en').find((s) => s.name === 'flats.csv')

    expect(fi?.text).toContain(';Jäsen, saa kirjata;')
    expect(en?.text).toContain(',"Member, can record",')
  })

  test('a share of a third is written with two decimals', () => {
    const data: ExportData = {
      ...empty,
      flats: [flat],
      ownership: [
        {
          propertyId: 'kuusikuja',
          owner: 'Jussi',
          share: 3333,
          validFrom: '2025-03-01',
          validTo: null,
          reason: 'gift',
        },
      ],
    }
    const text =
      exportFiles(data, 'fi').find((s) => s.name === 'omistus.csv')?.text ?? ''
    expect(text).toContain('Jussi;33,33;2025-03-01;;Lahja')
  })
})

describe('The paths of the files in the zip', () => {
  test('a receipt and a document have a folder per flat', () => {
    const data: ExportData = {
      ...empty,
      flats: [flat],
      entries: [entry({ id: 'r1', filename: 'vakuutus.pdf' })],
      documents: [
        {
          id: 'd1',
          propertyId: 'kuusikuja',
          tenancyId: null,
          kind: 'housing_company',
          category: 'financial_statement',
          name: 'Tilinpäätös 2025',
          date: '2026-04-28',
          filename: 'tilinpaatos.pdf',
        },
      ],
    }
    expect(exportPaths(data, 'fi')).toEqual({
      receipts: { r1: 'kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf' },
      documents: {
        d1: 'dokumentit/Kuusikuja 3 B 12/2026-04-28 tilinpaatos.pdf',
      },
    })
    expect(Object.keys(exportPaths(data, 'en').receipts)).toEqual(['r1'])
    expect(exportPaths(data, 'en').receipts.r1).toMatch(/^receipts\//)
    expect(exportPaths(data, 'sv').documents.d1).toMatch(/^dokument\//)
  })

  test('the same names on the same day get (2) and (3)', () => {
    const data: ExportData = {
      ...empty,
      flats: [flat],
      entries: [
        entry({ id: 'a', filename: 'kuitti.jpg' }),
        entry({ id: 'b', filename: 'kuitti.jpg' }),
        entry({ id: 'c', filename: 'Kuitti.jpg' }),
      ],
    }
    const { receipts } = exportPaths(data, 'fi')
    expect(receipts.a).toBe('kuitit/Kuusikuja 3 B 12/2026-02-01 kuitti.jpg')
    expect(receipts.b).toBe('kuitit/Kuusikuja 3 B 12/2026-02-01 kuitti (2).jpg')
    expect(receipts.c).toBe('kuitit/Kuusikuja 3 B 12/2026-02-01 Kuitti (3).jpg')
  })

  test('a street address with a slash is made safe', () => {
    const data: ExportData = {
      ...empty,
      flats: [{ ...flat, streetAddress: 'Kuusikuja 3 B/12' }],
      entries: [entry({ id: 'r1', filename: '../../x.pdf' })],
    }
    const path = exportPaths(data, 'fi').receipts.r1
    expect(path).toBe('kuitit/Kuusikuja 3 B-12/2026-02-01 -..-x.pdf')
    expect(path.split('/')).toHaveLength(3)
  })

  test('safeName leaves no structure behind', () => {
    expect(safeName('a/b\\c:d')).toBe('a-b-c-d')
    expect(safeName('..')).toBe('-')
    expect(safeName('  ')).toBe('-')
    expect(safeName('tab\there')).toBe('tab-here')
  })
})

describe('The text file about the export', () => {
  const now = new Date('2026-11-30T21:30:00.000Z')

  test('it names the time, the account and every spreadsheet', () => {
    const text = readMe(empty, [], 'fi', now)
    expect(text).toContain('2026-11-30 23:30')
    expect(text).toContain('Annika, annika@example.com')
    expect(text).toContain('- tili.csv:')
    expect(text).toContain('- dokumentit.csv:')
    expect(text).not.toContain('ei voitu ottaa mukaan')
  })

  test('it lists the files that could not be included', () => {
    const text = readMe(
      empty,
      ['kuitit/Kuusikuja 3 B 12/2026-02-01 a.pdf'],
      'fi',
      now,
    )
    expect(text).toContain('ei voitu ottaa mukaan')
    expect(text).toContain('- kuitit/Kuusikuja 3 B 12/2026-02-01 a.pdf')
  })

  test('it follows the language', () => {
    expect(readMe(empty, [], 'en', now)).toContain('Data downloaded')
    expect(readMe(empty, [], 'sv', now)).toContain('Uppgifterna laddades ner')
  })
})
