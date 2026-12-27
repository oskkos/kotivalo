// /demo: what the demo is, and the two people to look as (openspec:
// public-demo, "Entering the demo without an account"). The buttons are plain
// forms, so they work before the page's scripts have loaded.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { LanguageMenu } from '#/components/LanguageMenu'
import { Logo } from '#/components/Logo'
import { Page } from '#/components/Page'
import { LegalLinks } from '#/features/privacy/LegalLinks'
import { DEMO_NAMES, DEMO_ROLES, type DemoRole } from '#/lib/demo'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'

const texts: Record<DemoRole, () => string> = {
  annika: () => m.demo_role_annika(),
  oskari: () => m.demo_role_oskari(),
}

export function RolePage() {
  return (
    <Page width="form">
      <Stack
        component="header"
        direction="row"
        sx={{
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          px: 2.5,
          pt: 5,
        }}
      >
        <Stack sx={{ gap: 0.25 }}>
          <Logo />
          <Typography variant="body2" color="text.secondary">
            {m.app_tagline()}
          </Typography>
        </Stack>
        <LanguageMenu />
      </Stack>
      <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 3.5, pb: 3 }}>
        <Typography variant="h1">{m.demo_title()}</Typography>
        <Typography>{m.demo_intro()}</Typography>
        <Typography variant="h3" component="h2">
          {m.demo_choose()}
        </Typography>
        {DEMO_ROLES.map((role) => (
          <Box
            component="form"
            key={role}
            method="post"
            action="/api/demo/role"
          >
            <input type="hidden" name="role" value={role} />
            <Button
              type="submit"
              variant="outlined"
              fullWidth
              sx={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                textAlign: 'left',
                gap: 0.25,
                p: 2,
                // A card with two lines, not a pill.
                borderRadius: `${String(radii.card)}px`,
                bgcolor: 'background.paper',
              }}
            >
              <Box component="span" sx={{ fontSize: 18, fontWeight: 900 }}>
                {DEMO_NAMES[role]}
              </Box>
              <Box component="span" sx={{ fontWeight: 700 }}>
                {texts[role]()}
              </Box>
            </Button>
          </Box>
        ))}
        <LegalLinks from="/demo" />
      </Stack>
    </Page>
  )
}
