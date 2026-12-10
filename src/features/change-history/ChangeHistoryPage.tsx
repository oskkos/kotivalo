// A flat's change history page (openspec: change-history, "The change
// history page"): the last 90 days, newest first, 50 at a time.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { Reason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { ChangeList } from './ChangeList'
import { getChangeHistory } from './functions'
import type { ChangeHistoryPage as FirstPage } from './history.server'
import type { ChangeView } from './view'

interface Props {
  propertyId: string
  first: Pick<FirstPage, 'changes' | 'next'>
  onBack: () => void
}

const BACK = 'M15 5 L8 12 L15 19'

export function ChangeHistoryPage(props: Props) {
  const { propertyId } = props
  const [changes, setChanges] = useState<readonly ChangeView[]>(
    props.first.changes,
  )
  const [next, setNext] = useState(props.first.next)
  const [loading, setLoading] = useState(false)
  const [alert, setAlert] = useState<Reason>()

  async function more() {
    if (!next) {
      return
    }
    setLoading(true)
    setAlert(undefined)
    try {
      const page = await getChangeHistory({
        data: { propertyId, before: next },
      })
      if (!page.ok) {
        setAlert(page.reason)
        return
      }
      setChanges((shown) => [...shown, ...page.changes])
      setNext(page.next)
    } catch (error) {
      clientLog.error('change_history.load_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Page width="page">
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: '44px 1fr 44px',
          alignItems: 'center',
          px: 1.5,
          pt: 2,
          pb: 0.5,
        }}
      >
        <IconButton aria-label={m.change_back()} onClick={props.onBack}>
          <svg
            width={24}
            height={24}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={BACK} />
          </svg>
        </IconButton>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: 18, textAlign: 'center' }}
        >
          {m.change_page_title()}
        </Typography>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 1.5, px: 2.5, pt: 1.25, pb: 3 }}
      >
        <Typography variant="body2" color="text.secondary">
          {m.change_page_intro()}
        </Typography>
        {changes.length === 0 ? (
          <Typography
            sx={{
              bgcolor: 'background.paper',
              border: `1px solid ${roles.line.card}`,
              borderRadius: `${String(radii.card)}px`,
              px: 2,
              py: 1.75,
              fontSize: 14,
              fontWeight: 800,
            }}
          >
            {m.change_section_empty()}
          </Typography>
        ) : (
          <ChangeList changes={changes} propertyId={propertyId} />
        )}
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        {next ? (
          <Button
            variant="outlined"
            loading={loading}
            onClick={() => {
              void more()
            }}
            sx={{ minHeight: 48, borderRadius: 999 }}
          >
            {m.change_show_more()}
          </Button>
        ) : null}
      </Stack>
    </Page>
  )
}
