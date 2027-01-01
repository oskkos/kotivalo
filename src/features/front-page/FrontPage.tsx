// The front page at `/` for a visitor who isn't signed in (spec: "The public
// front page"). Needs no session; the route says whether Plus is for sale.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from '@tanstack/react-router'
import { LanguageMenu } from '#/components/LanguageMenu'
import { Logo } from '#/components/Logo'
import { Page } from '#/components/Page'
import { plusPriceText } from '#/features/plus-subscription/price-text'
import { LegalLinks } from '#/features/privacy/LegalLinks'
import { guideUrl, plusGuideUrl } from '#/lib/guide'
import { demoUrl } from '#/lib/demo'
import { plusPrice } from '#/lib/plus-price'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { roles } from '#/theme/roles'

function Section({ title, children }: { title: string; children: string }) {
  return (
    <Stack component="section" sx={{ gap: 0.5 }}>
      <Typography variant="h2">{title}</Typography>
      <Typography>{children}</Typography>
    </Stack>
  )
}

export function FrontPage({ plusForSale }: { plusForSale: boolean }) {
  const locale = getLocale()
  const does = [
    m.front_page_does_flats(),
    m.front_page_does_rent(),
    m.front_page_does_entries(),
    m.front_page_does_shares(),
    m.front_page_does_form(),
  ]
  const shots = [
    { src: '/screenshots/flats-list.png', alt: m.front_page_shot_flats_alt() },
    {
      src: '/screenshots/flat-details.png',
      alt: m.front_page_shot_details_alt(),
    },
    {
      src: '/screenshots/year-summary.png',
      alt: m.front_page_shot_summary_alt(),
    },
  ]
  return (
    <Page width="page" sx={{ pb: 4 }}>
      <Stack
        component="header"
        direction="row"
        sx={{
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          px: 2.5,
          pt: 7,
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
      <Stack component="main" sx={{ gap: 3, px: 2.5, pt: 3.5 }}>
        <Stack sx={{ gap: 1.75 }}>
          <Typography variant="h1">{m.front_page_heading()}</Typography>
          <Typography>{m.front_page_heading_text()}</Typography>
          <Stack sx={{ gap: 0.75 }}>
            <Button
              component={RouterLink}
              to="/sign-in"
              size="large"
              sx={{ minHeight: 56, fontSize: 17 }}
            >
              {m.front_page_sign_in()}
            </Button>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ textAlign: 'center' }}
            >
              {m.front_page_first_sign_in()}
            </Typography>
          </Stack>
          <Stack sx={{ gap: 0.75, alignItems: 'center' }}>
            <Button variant="outlined" href={demoUrl(locale)}>
              {m.front_page_demo()}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {m.front_page_demo_text()}
            </Typography>
          </Stack>
        </Stack>
        <Section title={m.front_page_for_title()}>
          {m.front_page_for_text()}
        </Section>
        <Section title={m.front_page_law_title()}>
          {m.front_page_law_text()}
        </Section>
        <Section title={m.front_page_changes_title()}>
          {m.front_page_changes_text()}
        </Section>
        <Section title={m.front_page_languages_title()}>
          {m.front_page_languages_text()}
        </Section>
        <Stack component="section" sx={{ gap: 0.5 }}>
          <Typography variant="h2">{m.front_page_does_title()}</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {does.map((line) => (
              <li key={line}>
                <Typography>{line}</Typography>
              </li>
            ))}
          </Box>
        </Stack>
        <Stack component="section" sx={{ gap: 1.5 }}>
          <Typography variant="h2">{m.front_page_shots_title()}</Typography>
          {/* Scrolls sideways on a phone: focusable, so a keyboard can scroll it. */}
          <Stack
            direction="row"
            role="region"
            aria-label={m.front_page_shots_title()}
            tabIndex={0}
            sx={{
              gap: 1.5,
              overflowX: 'auto',
              pb: 1,
              alignItems: 'flex-start',
            }}
          >
            {shots.map(({ src, alt }) => (
              <Box
                key={src}
                component="img"
                src={src}
                alt={alt}
                width={780}
                height={1688}
                loading="lazy"
                sx={{
                  width: 220,
                  height: 'auto',
                  flexShrink: 0,
                  borderRadius: 2,
                  border: `1px solid ${roles.line.card}`,
                }}
              />
            ))}
          </Stack>
        </Stack>
        {/* Planned (#143, #134), without dates: every line must stay true. */}
        <Stack component="section" sx={{ gap: 0.5 }}>
          <Typography variant="h2">{m.front_page_coming_title()}</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {[m.front_page_coming_tenant(), m.front_page_coming_lease()].map(
              (line) => (
                <li key={line}>
                  <Typography>{line}</Typography>
                </li>
              ),
            )}
          </Box>
        </Stack>
        <Stack component="section" sx={{ gap: 0.5 }}>
          <Typography variant="h2">{m.front_page_plans_title()}</Typography>
          <Typography>{m.front_page_plans_free()}</Typography>
          <Typography>{m.front_page_plans_plus()}</Typography>
          {plusForSale ? (
            <Typography>
              {m.front_page_plans_price({
                year: plusPriceText(plusPrice('year'), 'year', locale),
                month: plusPriceText(plusPrice('month'), 'month', locale),
              })}
            </Typography>
          ) : null}
          <Link href={plusGuideUrl(locale)} sx={{ fontWeight: 800 }}>
            {m.front_page_plans_link()}
          </Link>
        </Stack>
        <Link href={guideUrl(locale)} sx={{ fontWeight: 800 }}>
          {m.front_page_guide_link()}
        </Link>
        <LegalLinks from="/" centered />
      </Stack>
    </Page>
  )
}
