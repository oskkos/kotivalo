import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { flushClientLog } from '#/lib/client-log'
import type { ExportData } from './export-data'
import { DownloadButton, type Built } from './DownloadButton'

vi.mock('./functions', () => ({ getExportData: vi.fn() }))

const data = { account: { name: 'Annika' } } as ExportData

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("Downloading one's data", () => {
  test('the button is disabled and shows the progress while it runs', async () => {
    let finish: (value: Built) => void = () => {
      /* set below */
    }
    let report: (done: number, total: number) => void = () => {
      /* set below */
    }
    const build = vi.fn(
      (
        _data: ExportData,
        onProgress: (done: number, total: number) => void,
      ) => {
        report = onProgress
        return new Promise<Built>((resolve) => {
          finish = resolve
        })
      },
    )
    const save = vi.fn()
    const user = userEvent.setup()
    render(
      <DownloadButton
        load={() => Promise.resolve(data)}
        build={build}
        save={save}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Download your data' }))
    await waitFor(() => {
      expect(build).toHaveBeenCalled()
    })
    report(3, 12)
    expect(
      await screen.findByRole('button', { name: 'Downloading… 3/12' }),
    ).toBeDisabled()
    finish({
      blob: new Blob(['zip']),
      fileName: 'kotivalo-2026-11-30.zip',
      missing: 0,
    })
    expect(
      await screen.findByRole('button', { name: 'Download your data' }),
    ).toBeEnabled()
    expect(save).toHaveBeenCalledWith(
      expect.any(Blob),
      'kotivalo-2026-11-30.zip',
    )
    expect(
      await screen.findByText('Downloaded: kotivalo-2026-11-30.zip'),
    ).toBeVisible()
  })

  test('the notice says how many files are missing', async () => {
    const user = userEvent.setup()
    render(
      <DownloadButton
        load={() => Promise.resolve(data)}
        build={() =>
          Promise.resolve({
            blob: new Blob(['zip']),
            fileName: 'kotivalo-2026-11-30.zip',
            missing: 2,
          })
        }
        save={vi.fn()}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Download your data' }))
    expect(
      await screen.findByText(
        'Downloaded: kotivalo-2026-11-30.zip. Files missing: 2, see read-me.txt.',
      ),
    ).toBeVisible()
  })

  test('A lost connection shows the error and enables the button again', async () => {
    const send = vi.fn(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    )
    vi.stubGlobal('fetch', send)
    const save = vi.fn()
    const user = userEvent.setup()
    render(
      <DownloadButton
        load={() => Promise.resolve(data)}
        build={() => Promise.reject(new TypeError('Failed to fetch'))}
        save={save}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Download your data' }))
    expect(
      await screen.findByText('Your data could not be downloaded.'),
    ).toBeVisible()
    expect(
      screen.getByText('Check your network connection and try again.'),
    ).toBeVisible()
    expect(save).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: 'Download your data' }),
    ).toBeEnabled()
    flushClientLog()
  })

  test('An unexpected failure shows the general error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))),
    )
    const user = userEvent.setup()
    render(
      <DownloadButton
        load={() => Promise.reject(new Error('boom'))}
        build={vi.fn()}
        save={vi.fn()}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Download your data' }))
    expect(
      await screen.findByText('Your data could not be downloaded.'),
    ).toBeVisible()
    expect(
      screen.queryByText('Check your network connection and try again.'),
    ).toBeNull()
    flushClientLog()
  })
})
