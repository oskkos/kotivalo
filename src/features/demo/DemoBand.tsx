// The band on every page of the demo opened in a role (openspec: public-demo,
// "The band names the demo and the role").
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useDemo } from '#/components/use-demo'
import { DEMO_NAMES, demoSignUpUrl } from '#/lib/demo'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { TOUCH_TARGET } from '#/theme/theme'

const linkSx = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: TOUCH_TARGET,
  color: 'text.primary',
  textDecorationColor: 'currentColor',
  fontWeight: 800,
}

export function DemoBand() {
  const demo = useDemo()
  if (!demo?.role) {
    return null
  }
  return (
    <Stack
      component="aside"
      aria-label={m.demo_band_label()}
      direction="row"
      sx={{
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: 2,
        px: 2,
        bgcolor: 'tint.lavender',
        color: 'text.primary',
      }}
    >
      {/* On a phone the two links share the row under the text. */}
      <Typography
        variant="body2"
        sx={{
          pt: 1,
          pb: { sm: 1 },
          width: { xs: '100%', sm: 'auto' },
          textAlign: 'center',
        }}
      >
        {m.demo_band({ name: DEMO_NAMES[demo.role] })}
        <Box component="span" sx={{ fontWeight: 900 }}>
          {demo.role === 'annika' ? m.demo_band_plus() : m.demo_band_free()}
        </Box>
      </Typography>
      <Link href="/demo" variant="body2" sx={linkSx}>
        {m.demo_change_role()}
      </Link>
      <Link href={demoSignUpUrl(getLocale())} variant="body2" sx={linkSx}>
        {m.demo_create_account()}
      </Link>
    </Stack>
  )
}
