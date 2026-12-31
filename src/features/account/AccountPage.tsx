// /account (Design canvas: TiliKevyt): the display name and address, the
// language, the appearance, the reminder switch and signing out (openspec:
// account, reminders).
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState, type ReactNode } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { useDemo } from '#/components/use-demo'
import { SupportLink } from '#/components/SupportLink'
import { LegalLinks } from '#/features/privacy/LegalLinks'
import { clientLog } from '#/lib/client-log'
import {
  COLOR_SCHEMES,
  writeColorSchemeCookie,
  type ColorScheme,
} from '#/lib/color-scheme'
import { guideUrl } from '#/lib/guide'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import {
  getLocale,
  locales,
  setLocale,
  type Locale,
} from '#/paraglide/runtime.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { AccountAvatar } from './AccountAvatar'
import { DATA_SECTION_ID } from './data-section-id'
import { setAccountColorScheme, setAccountLanguage } from './functions'
import { NameDialog } from './NameDialog'
import { TOUCH_TARGET } from '#/theme/theme'
import { Page } from '#/components/Page'
import { DownloadButton } from '#/features/data-export/DownloadButton'
import { AppSection } from '#/features/install/AppSection'
import { ReminderSection } from '#/features/reminders/ReminderSection'

interface Props {
  name: string
  email: string
  locale: Locale
  colorScheme: ColorScheme
  /** The bottom navigation bar. */
  bottomNav?: ReactNode
  /** The row that opens what is new, below the profile. */
  whatsNewRow?: ReactNode
  /** The Kotivalo Plus card, below that row. */
  plusCard?: ReactNode
  /** The stored switch for email reminders. */
  reminderEmails: boolean
  /** Some flat of the user's is covered by Plus. */
  hasCoveredFlat: boolean
  /** The VAPID public key for the device switch. */
  pushPublicKey: string
  onSignOut: () => void
  /** Opens the page that deletes the account. */
  onDeleteAccount: () => void
  /** Opens the page for changing the email address. */
  onChangeEmail: () => void
  /** Reloads the signed-in user after the name was changed. */
  onNameSaved: () => Promise<void>
  /** Loads the app again in the new language; it is already stored. */
  onLanguageChanged: (locale: Locale) => void
  /** Applies the new appearance to the page; it is already stored. */
  onColorSchemeChanged: (scheme: ColorScheme) => void
}

// Each language's name in itself.
const names: Record<Locale, () => string> = {
  fi: () => m.language_fi(),
  sv: () => m.language_sv(),
  en: () => m.language_en(),
}

// Like ChoiceField: the pressed one in the primary colour.
function choiceSx(pressed: boolean) {
  return {
    minWidth: 0,
    minHeight: 48,
    paddingInline: 1,
    borderRadius: `${String(radii.input)}px`,
    fontSize: 15,
    fontWeight: 900,
    ...(pressed
      ? {
          bgcolor: 'primary.main',
          borderColor: 'primary.main',
          color: 'primary.contrastText',
          '&:hover': { bgcolor: 'primary.main' },
        }
      : {
          bgcolor: 'background.paper',
          '&:hover': { bgcolor: roles.tint.sand },
        }),
  }
}

function LanguageChoice({
  current,
  onChanged,
}: {
  current: Locale
  onChanged: (locale: Locale) => void
}) {
  const headingId = useId()
  const demo = useDemo()
  const [saving, setSaving] = useState<Locale>()
  const [alert, setAlert] = useState<AlertReason>()

  async function choose(locale: Locale) {
    if (locale === current) {
      return
    }
    setAlert(undefined)
    setSaving(locale)
    if (demo) {
      // Kept in the browser only: Paraglide sets its cookie and reloads.
      void setLocale(locale)
      return
    }
    try {
      await setAccountLanguage({ data: { locale } })
      // The page reloads; the buttons stay disabled until then.
      onChanged(locale)
    } catch (error) {
      clientLog.error('account.language_save_failed', {}, error)
      setAlert(failureReason(error))
      setSaving(undefined)
    }
  }

  return (
    <Stack component="section" sx={{ gap: 1 }}>
      <Typography id={headingId} variant="h3" component="h2">
        {m.account_language()}
      </Typography>
      <Box
        role="group"
        aria-labelledby={headingId}
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${String(locales.length)}, minmax(0, 1fr))`,
          gap: 1,
        }}
      >
        {locales.map((locale) => {
          const pressed = locale === current
          return (
            <Button
              key={locale}
              type="button"
              variant="outlined"
              lang={locale}
              aria-pressed={pressed}
              disabled={saving !== undefined}
              loading={saving === locale}
              onClick={() => {
                void choose(locale)
              }}
              sx={choiceSx(pressed)}
            >
              {names[locale]()}
            </Button>
          )
        })}
      </Box>
      {/* The demo sends no email and saves nothing to the account. */}
      {demo ? null : (
        <Typography variant="body2" color="text.secondary">
          {m.account_language_help()}
        </Typography>
      )}
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
    </Stack>
  )
}

const schemeNames: Record<ColorScheme, () => string> = {
  system: () => m.account_appearance_system(),
  light: () => m.account_appearance_light(),
  dark: () => m.account_appearance_dark(),
}

// The appearance (spec: "Choosing the appearance"): stored at once and
// applied to the open page, no reload.
function AppearanceChoice(props: {
  current: ColorScheme
  onChanged: (scheme: ColorScheme) => void
}) {
  const headingId = useId()
  const demo = useDemo()
  const [current, setCurrent] = useState(props.current)
  const [saving, setSaving] = useState<ColorScheme>()
  const [alert, setAlert] = useState<AlertReason>()

  async function choose(scheme: ColorScheme) {
    if (scheme === current) {
      return
    }
    setAlert(undefined)
    if (demo) {
      // The cookie the server renders from; nothing is stored on an account.
      writeColorSchemeCookie(scheme)
      setCurrent(scheme)
      props.onChanged(scheme)
      return
    }
    setSaving(scheme)
    try {
      await setAccountColorScheme({ data: { colorScheme: scheme } })
      setCurrent(scheme)
      props.onChanged(scheme)
    } catch (error) {
      clientLog.error('account.color_scheme_save_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setSaving(undefined)
    }
  }

  return (
    <Stack component="section" sx={{ gap: 1 }}>
      <Typography id={headingId} variant="h3" component="h2">
        {m.account_appearance()}
      </Typography>
      <Box
        role="group"
        aria-labelledby={headingId}
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${String(COLOR_SCHEMES.length)}, minmax(0, 1fr))`,
          gap: 1,
        }}
      >
        {COLOR_SCHEMES.map((scheme) => {
          const pressed = scheme === current
          return (
            <Button
              key={scheme}
              type="button"
              variant="outlined"
              aria-pressed={pressed}
              disabled={saving !== undefined}
              loading={saving === scheme}
              onClick={() => {
                void choose(scheme)
              }}
              sx={{ ...choiceSx(pressed), lineHeight: 1.2 }}
            >
              {schemeNames[scheme]()}
            </Button>
          )
        })}
      </Box>
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
    </Stack>
  )
}

// Downloading one's data (openspec: data-export).
function DataSection() {
  const headingId = useId()
  return (
    <Stack
      component="section"
      id={DATA_SECTION_ID}
      aria-labelledby={headingId}
      sx={{ gap: 1 }}
    >
      <Typography id={headingId} variant="h3" component="h2">
        {m.data_export_title()}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {m.data_export_help()}
      </Typography>
      <DownloadButton />
    </Stack>
  )
}

// Deleting the account (openspec: account-deletion): a page of its own.
function DeleteSection({ onOpen }: { onOpen: () => void }) {
  const headingId = useId()
  return (
    <Stack component="section" aria-labelledby={headingId} sx={{ gap: 1 }}>
      <Typography id={headingId} variant="h3" component="h2">
        {m.account_delete_title()}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {m.account_delete_section_text()}
      </Typography>
      <Button variant="outlined" color="error" onClick={onOpen}>
        {m.account_delete_title()}
      </Button>
    </Stack>
  )
}

function SupportCard() {
  const headingId = useId()
  return (
    <Stack
      component="section"
      aria-labelledby={headingId}
      sx={{
        gap: 0.5,
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        p: 2,
      }}
    >
      <Typography id={headingId} variant="h3" component="h2">
        {m.account_support_title()}
      </Typography>
      <Typography>
        <Link
          href={guideUrl(getLocale())}
          target="_blank"
          rel="noopener"
          sx={{ fontWeight: 800 }}
        >
          {m.account_guide_link()}
        </Link>
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {m.account_support_text()}
      </Typography>
      <Typography sx={{ overflowWrap: 'anywhere' }}>
        <SupportLink />
      </Typography>
      <LegalLinks from="/account" />
    </Stack>
  )
}

export function AccountPage(props: Props) {
  const [naming, setNaming] = useState(false)
  const demo = useDemo()

  return (
    <Page width="form">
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
        <span />
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: 18, textAlign: 'center' }}
        >
          {m.account_title()}
        </Typography>
      </Box>
      <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 1.25, pb: 2.5 }}>
        <Stack
          component="section"
          direction="row"
          sx={{
            alignItems: 'center',
            gap: 1.75,
            bgcolor: 'background.paper',
            border: `1px solid ${roles.line.card}`,
            borderRadius: `${String(radii.card)}px`,
            py: 1.75,
            pl: 2,
            pr: 1,
          }}
        >
          <AccountAvatar name={props.name} size={52} />
          <Stack sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 17, fontWeight: 900 }}>
              {props.name}
            </Typography>
            {/* One line, cut with an ellipsis as on the Design canvas: a
                long address broke mid-word beside the button. */}
            <Typography
              variant="body2"
              color="text.secondary"
              noWrap
              title={props.email}
            >
              {props.email}
            </Typography>
            <Button
              variant="text"
              size="small"
              onClick={props.onChangeEmail}
              sx={{
                alignSelf: 'flex-start',
                minHeight: TOUCH_TARGET,
                px: 0,
                textDecoration: 'underline',
              }}
            >
              {m.account_email_change_link()}
            </Button>
          </Stack>
          <Button
            variant="outlined"
            size="small"
            onClick={() => {
              setNaming(true)
            }}
            sx={{ flexShrink: 0, bgcolor: 'background.paper' }}
          >
            {m.account_change_name()}
          </Button>
        </Stack>
        {props.whatsNewRow}
        {props.plusCard}
        <LanguageChoice
          current={props.locale}
          onChanged={props.onLanguageChanged}
        />
        <AppearanceChoice
          current={props.colorScheme}
          onChanged={props.onColorSchemeChanged}
        />
        <ReminderSection
          reminderEmails={props.reminderEmails}
          hasCoveredFlat={props.hasCoveredFlat}
          pushPublicKey={props.pushPublicKey}
        />
        {demo ? null : <AppSection />}
        <DataSection />
        <SupportCard />
        <DeleteSection onOpen={props.onDeleteAccount} />
        {/* The demo has no signing out: the role is changed in the band. */}
        {demo ? null : (
          <Button
            variant="text"
            onClick={props.onSignOut}
            sx={{ alignSelf: 'center', textDecoration: 'underline' }}
          >
            {m.sign_out()}
          </Button>
        )}
      </Stack>
      {naming ? (
        <NameDialog
          name={props.name}
          onClose={() => {
            setNaming(false)
          }}
          onSaved={props.onNameSaved}
        />
      ) : null}
      {props.bottomNav}
    </Page>
  )
}
