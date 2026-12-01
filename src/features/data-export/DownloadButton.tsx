// The account page's *Lataa tiedot* button (openspec: data-export,
// "Downloading one's data"): asks the server for the rows, fetches the files
// and builds the ZIP in the browser, and saves it. Nothing is stored, so
// nothing is logged on success; a failure is logged with counts only.
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Button from '@mui/material/Button'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import { useState } from 'react'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import { reasonText } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import type { ExportData } from './export-data'
import { getExportData } from './functions'

/** How far the export has got: files fetched of all. */
export interface Progress {
  done: number
  total: number
}

/** The ZIP, its name and how many files had to be left out. */
export interface Built {
  blob: Blob
  fileName: string
  missing: number
}

interface Props {
  /** Loads the rows; the server function by default. */
  load?: () => Promise<ExportData>
  /** Builds the ZIP and names it; the real builder, loaded on demand, by default. */
  build?: (
    data: ExportData,
    onProgress: (done: number, total: number) => void,
  ) => Promise<Built>
  /** Hands the file to the browser. */
  save?: (blob: Blob, fileName: string) => void
}

const loadRows = () => getExportData()

async function buildZip(
  data: ExportData,
  onProgress: (done: number, total: number) => void,
): Promise<Built> {
  const [{ buildExport }, { exportFileName }] = await Promise.all([
    import('./zip'),
    import('./export-files'),
  ])
  const { blob, missing } = await buildExport(
    data,
    getLocale(),
    (url, signal) => fetch(url, { credentials: 'same-origin', signal }),
    onProgress,
  )
  return { blob, fileName: exportFileName(data), missing }
}

/** Downloads through a link clicked from code, then lets the URL go. */
function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function DownloadButton(props: Props) {
  const load = props.load ?? loadRows
  const build = props.build ?? buildZip
  const save = props.save ?? saveBlob
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<Progress | undefined>()
  const [failed, setFailed] = useState<'network' | 'unexpected' | undefined>()
  const [notice, setNotice] = useState<string | undefined>()

  const download = async () => {
    setBusy(true)
    setProgress(undefined)
    setFailed(undefined)
    setNotice(undefined)
    let files = 0
    try {
      const data = await load()
      const { blob, fileName, missing } = await build(data, (done, total) => {
        files = total
        setProgress({ done, total })
      })
      save(blob, fileName)
      setNotice(
        missing > 0
          ? m.data_export_notice_missing({
              file: fileName,
              count: String(missing),
            })
          : m.data_export_notice({ file: fileName }),
      )
    } catch (error) {
      clientLog.error('data_export.failed', { files }, error)
      setFailed(failureReason(error))
    } finally {
      setBusy(false)
      setProgress(undefined)
    }
  }

  return (
    <Stack sx={{ gap: 1 }}>
      <Button
        variant="contained"
        color="accent"
        disabled={busy}
        onClick={() => {
          void download()
        }}
        sx={{ borderRadius: 999, minHeight: 48 }}
      >
        {!busy
          ? m.data_export_button()
          : progress && progress.total > 0
            ? m.data_export_progress({
                done: String(progress.done),
                total: String(progress.total),
              })
            : m.data_export_busy()}
      </Button>
      {failed === undefined ? null : (
        <Alert severity="error">
          <AlertTitle>{m.data_export_failed()}</AlertTitle>
          {reasonText(failed).text}
        </Alert>
      )}
      <Snackbar
        open={notice !== undefined}
        autoHideDuration={6000}
        onClose={(_event, reason) => {
          if (reason !== 'clickaway') {
            setNotice(undefined)
          }
        }}
        message={notice}
        slotProps={{
          content: {
            role: 'status',
            sx: { bgcolor: 'primary.main', color: 'primary.contrastText' },
          },
        }}
      />
    </Stack>
  )
}
