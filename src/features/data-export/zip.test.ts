import { unzipSync, strFromU8 } from 'fflate'
import { describe, expect, test, vi } from 'vitest'
import type { ExportData } from './export-data'
import {
  buildExport,
  FETCH_CONCURRENCY,
  FileStatusError,
  fileCount,
} from './zip'

const data: ExportData = {
  exportedAt: '2026-11-30T10:00:00.000Z',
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
  flats: [
    {
      id: 'k',
      streetAddress: 'Kuusikuja 3 B 12',
      postcode: '33100',
      city: 'Tampere',
      roomCount: 2,
      floorArea: 485,
      housingCompanyName: null,
      businessId: null,
      apartmentNumber: null,
      role: 'owner',
      archived: false,
    },
  ],
  ownership: [],
  tenancies: [],
  rents: [],
  occupants: [],
  tenantFees: [],
  rentPayments: [],
  depositReturns: [],
  entries: [
    {
      propertyId: 'k',
      type: 'expense',
      category: 'insurance',
      improvementDeduction: null,
      amount: 18600,
      date: '2026-02-01',
      note: null,
      receipt: {
        id: 'r1',
        filename: 'vakuutus.pdf',
        contentType: 'application/pdf',
        size: 4,
      },
    },
  ],
  charges: [],
  monthExceptions: [],
  treatments: [],
  usageCharges: [],
  buildingContacts: [],
  buildingNotes: [],
  documents: [
    {
      id: 'd1',
      propertyId: 'k',
      tenancyId: null,
      kind: 'housing_company',
      category: 'financial_statement',
      name: 'Tilinpäätös 2025',
      date: '2026-04-28',
      filename: 'tilinpaatos.pdf',
    },
  ],
}

const bytes = (...values: number[]) => new Uint8Array(values)
const ok = (content: Uint8Array) => ({
  status: 200,
  arrayBuffer: () => Promise.resolve(content.buffer as ArrayBuffer),
})

async function unzip(built: { blob: Blob }) {
  return unzipSync(new Uint8Array(await built.blob.arrayBuffer()))
}

describe('Receipts and documents in the data export', () => {
  test('A receipt and a document are in the ZIP with their own bytes', async () => {
    const fetchFile = vi.fn((url: string) =>
      Promise.resolve(
        ok(url === '/api/receipts/r1' ? bytes(1, 2, 3, 4) : bytes(9, 8)),
      ),
    )
    const progress = vi.fn()
    const built = await buildExport(data, 'fi', fetchFile, progress)
    const files = await unzip(built)
    expect([
      ...(files['kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf'] ?? []),
    ]).toEqual([1, 2, 3, 4])
    expect([
      ...(files['dokumentit/Kuusikuja 3 B 12/2026-04-28 tilinpaatos.pdf'] ??
        []),
    ]).toEqual([9, 8])
    expect(Object.keys(files)).toContain('kirjaukset.csv')
    expect(Object.keys(files)).toContain('lue-minut.txt')
    expect(fetchFile).toHaveBeenCalledWith(
      '/api/receipts/r1',
      expect.any(AbortSignal),
    )
    expect(fetchFile).toHaveBeenCalledWith(
      '/api/documents/d1',
      expect.any(AbortSignal),
    )
    expect(progress.mock.calls.at(-1)).toEqual([2, 2])
    expect(built.blob.type).toBe('application/zip')
    expect(built.missing).toBe(0)
  })

  test('A file whose access was removed is left out and counted', async () => {
    const fetchFile = (url: string) =>
      Promise.resolve(
        url === '/api/documents/d1'
          ? {
              status: 403,
              arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
            }
          : ok(bytes(9)),
      )
    const built = await buildExport(data, 'fi', fetchFile, vi.fn())
    expect(built.missing).toBe(1)
    const files = await unzip(built)
    expect(strFromU8(files['lue-minut.txt'] ?? new Uint8Array())).toContain(
      '- dokumentit/Kuusikuja 3 B 12/2026-04-28 tilinpaatos.pdf',
    )
  })

  test('A file the server no longer has is left out and listed', async () => {
    const fetchFile = (url: string) =>
      Promise.resolve(
        url === '/api/receipts/r1'
          ? {
              status: 404,
              arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
            }
          : ok(bytes(9)),
      )
    const files = await unzip(await buildExport(data, 'fi', fetchFile, vi.fn()))
    expect(Object.keys(files)).not.toContain(
      'kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf',
    )
    const readMe = strFromU8(files['lue-minut.txt'] ?? new Uint8Array())
    expect(readMe).toContain(
      '- kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf',
    )
    expect(Object.keys(files)).toContain(
      'dokumentit/Kuusikuja 3 B 12/2026-04-28 tilinpaatos.pdf',
    )
  })

  test('A lost connection rejects and nothing is built', async () => {
    const fetchFile = () => Promise.reject(new TypeError('Failed to fetch'))
    await expect(buildExport(data, 'fi', fetchFile, vi.fn())).rejects.toThrow(
      'Failed to fetch',
    )
  })

  test('A lost connection stops the other fetches', async () => {
    const many: ExportData = {
      ...data,
      entries: [],
      documents: Array.from({ length: 10 }, (_, i) => ({
        ...data.documents[0],
        id: `d${String(i)}`,
        filename: `f${String(i)}.pdf`,
      })),
    }
    const signals: AbortSignal[] = []
    const fetchFile = vi.fn(async (url: string, signal: AbortSignal) => {
      signals.push(signal)
      if (url === '/api/documents/d0') {
        throw new TypeError('Failed to fetch')
      }
      await new Promise((resolve) => setTimeout(resolve, 2))
      return ok(bytes(1))
    })
    const progress = vi.fn()
    await expect(buildExport(many, 'fi', fetchFile, progress)).rejects.toThrow(
      'Failed to fetch',
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetchFile).toHaveBeenCalledTimes(FETCH_CONCURRENCY)
    expect(progress.mock.calls).toEqual([[0, 10]])
    expect(signals.every((signal) => signal.aborted)).toBe(true)
  })

  test('The files are fetched four at a time', async () => {
    const many: ExportData = {
      ...data,
      documents: Array.from({ length: 10 }, (_, i) => ({
        ...data.documents[0],
        id: `d${String(i)}`,
        filename: `f${String(i)}.pdf`,
      })),
    }
    let running = 0
    let peak = 0
    const fetchFile = async () => {
      running += 1
      peak = Math.max(peak, running)
      await new Promise((resolve) => setTimeout(resolve, 2))
      running -= 1
      return ok(bytes(1))
    }
    await buildExport(many, 'fi', fetchFile, vi.fn())
    expect(peak).toBe(FETCH_CONCURRENCY)
    expect(fileCount(many)).toBe(11)
  })

  test('A server error on a file rejects and nothing is built', async () => {
    const fetchFile = (url: string) =>
      Promise.resolve(
        url === '/api/receipts/r1'
          ? {
              status: 500,
              arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
            }
          : ok(bytes(9)),
      )
    await expect(
      buildExport(data, 'fi', fetchFile, vi.fn()),
    ).rejects.toBeInstanceOf(FileStatusError)
  })

  test('A user with no files gets the spreadsheets and the text file', async () => {
    const fetchFile = vi.fn()
    const files = await unzip(
      await buildExport(
        { ...data, entries: [], documents: [] },
        'en',
        fetchFile,
        vi.fn(),
      ),
    )
    expect(fetchFile).not.toHaveBeenCalled()
    expect(Object.keys(files)).toContain('entries.csv')
    expect(Object.keys(files)).toContain('read-me.txt')
  })
})
