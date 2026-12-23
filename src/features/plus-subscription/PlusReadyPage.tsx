// /plus/ready: after buying (openspec: plus-subscription, "The page after
// buying"): what still needs the user, and what works already.
import Button from '@mui/material/Button'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link } from '@tanstack/react-router'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { Page } from '#/components/Page'
import { PlusMark } from '#/components/PlusMark'
import { readPushDevice } from '#/features/reminders/push-device'
import { clientLog } from '#/lib/client-log'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import type { FlatWithoutAccount } from './ready.server'

const linkSx = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: 44,
  fontWeight: 800,
} as const

function Section(props: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <Stack
      component="section"
      aria-labelledby={id}
      sx={{
        gap: 1,
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        p: 2,
      }}
    >
      <Typography id={id} variant="h3" component="h2">
        {props.title}
      </Typography>
      <Stack component="ul" sx={{ gap: 1, m: 0, p: 0, listStyle: 'none' }}>
        {props.children}
      </Stack>
    </Stack>
  )
}

function Item(props: { text: string; children?: ReactNode }) {
  return (
    <Stack component="li" sx={{ alignItems: 'flex-start' }}>
      <Typography sx={{ fontWeight: 800 }}>{props.text}</Typography>
      {props.children}
    </Stack>
  )
}

/**
 * Whether this browser already gets notifications. Only the browser knows,
 * so the item shows until it answers.
 */
function usePushOn(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const mounted = { current: true }
    readPushDevice().then(
      (state) => {
        if (mounted.current) {
          setOn(state === 'on')
        }
      },
      (error: unknown) => {
        clientLog.error('reminders.push_state_failed', {}, error)
      },
    )
    return () => {
      mounted.current = false
    }
  }, [])
  return on
}

export function PlusReadyPage(props: {
  /** The flats whose tenancy has no rent account yet. */
  flats: readonly FlatWithoutAccount[]
}) {
  const pushOn = usePushOn()
  return (
    <Page width="form">
      <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 5, pb: 4 }}>
        <Stack sx={{ gap: 1, alignItems: 'center', textAlign: 'center' }}>
          <PlusMark size={56} />
          <Typography variant="h1">{m.plus_ready_title()}</Typography>
        </Stack>
        {props.flats.length === 0 && pushOn ? null : (
          <Section title={m.plus_ready_todo_title()}>
            {props.flats.length === 0 ? null : (
              <Item text={m.plus_ready_account()}>
                {props.flats.map((flat) => (
                  <MuiLink
                    key={flat.id}
                    href={`/properties/${flat.id}/tenancy`}
                    sx={linkSx}
                  >
                    {flat.streetAddress}
                  </MuiLink>
                ))}
              </Item>
            )}
            {pushOn ? null : (
              <Item text={m.plus_ready_push()}>
                <MuiLink component={Link} to="/account" sx={linkSx}>
                  {m.plus_ready_push_link()}
                </MuiLink>
              </Item>
            )}
          </Section>
        )}
        <Section title={m.plus_ready_works_title()}>
          <Item text={m.plus_ready_reminders()} />
          <Item text={m.plus_ready_statistics()}>
            <MuiLink component={Link} to="/statistics" sx={linkSx}>
              {m.plus_ready_statistics_link()}
            </MuiLink>
          </Item>
          <Item text={m.plus_ready_history()} />
          <Item text={m.plus_benefit_flats_title()}>
            <MuiLink component={Link} to="/properties/new" sx={linkSx}>
              {m.plus_ready_add_flat()}
            </MuiLink>
          </Item>
        </Section>
        <Button
          component={Link}
          to="/"
          size="large"
          sx={{ minHeight: 56, fontSize: 17 }}
        >
          {m.plus_ready_done()}
        </Button>
      </Stack>
    </Page>
  )
}

/** The payment has been made but isn't confirmed, or couldn't be checked. */
export function PaymentConfirming(props: { onCheck: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <Page width="form">
      <Stack component="main" sx={{ gap: 2, px: 2.5, py: 6 }}>
        <Typography variant="h1">{m.plus_confirming_title()}</Typography>
        <Typography>{m.plus_confirming_text()}</Typography>
        <Button
          loading={busy}
          onClick={() => {
            setBusy(true)
            void props.onCheck().finally(() => {
              setBusy(false)
            })
          }}
          sx={{ alignSelf: 'flex-start' }}
        >
          {m.plus_confirming_check()}
        </Button>
      </Stack>
    </Page>
  )
}
