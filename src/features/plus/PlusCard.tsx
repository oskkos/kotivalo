// The Kotivalo Plus card on the account page (openspec: plus, "The Kotivalo
// Plus card on the account page"), plum like the Design canvas's Tilaus card:
// the plan, what it includes, the flats against the free tier's limit and
// the storage use. Buying and managing come from the plus-subscription
// feature as `children`, at the bottom.
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { PlusLine, PlusMark } from '#/components/PlusMark'
import { formatFileSize } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { FREE_STORAGE_BYTES, PLUS_STORAGE_BYTES } from '#/server/files/quota'
import type { PlanStatus } from './plus.server'

export function PlusCard(props: { status: PlanStatus; children?: ReactNode }) {
  const { status } = props
  const plusStorage = formatFileSize(PLUS_STORAGE_BYTES)
  return (
    <Stack
      component="section"
      aria-labelledby="plus-card-title"
      sx={{
        gap: 0.75,
        bgcolor: 'hero.main',
        color: 'hero.contrastText',
        borderRadius: `${String(radii.card)}px`,
        px: 2.25,
        py: 2,
      }}
    >
      <Typography
        variant="caption"
        sx={{ color: 'hero.muted', fontWeight: 800, letterSpacing: 0.4 }}
      >
        {m.plus_card_label()}
      </Typography>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        {status.hasPlus ? (
          <PlusMark size={30} surface="hero" label={m.plus_mark_label()} />
        ) : null}
        <Typography
          id="plus-card-title"
          variant="h3"
          component="h2"
          sx={{ fontSize: 22, fontWeight: 900 }}
        >
          {status.hasPlus ? 'Kotivalo Plus' : m.plus_card_free_title()}
        </Typography>
      </Stack>
      <Typography variant="body2" sx={{ fontWeight: 800 }}>
        {status.hasPlus
          ? m.plus_card_plus_includes({ storage: plusStorage })
          : m.plus_card_free_includes({
              storage: formatFileSize(FREE_STORAGE_BYTES),
            })}
      </Typography>
      {status.hasPlus ? null : (
        <Typography variant="body2" sx={{ fontWeight: 800 }}>
          {m.plus_card_flats({
            count: String(status.counted),
            limit: String(status.limit),
          })}
        </Typography>
      )}
      <Typography variant="body2" sx={{ fontWeight: 800 }}>
        {m.plus_card_storage({
          used: formatFileSize(status.usedBytes),
          limit: formatFileSize(status.limitBytes),
        })}
      </Typography>
      {status.hasPlus ? null : (
        <PlusLine surface="hero" color="hero.muted">
          {m.plus_card_upgrade({ storage: plusStorage })}
        </PlusLine>
      )}
      {props.children}
    </Stack>
  )
}
