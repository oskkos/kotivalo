// The card *Talon tiedot* on the flat details page (openspec: building-info,
// "The building info on the flat details page"): the building's contacts and
// notes, for everyone with access to the flat. The numbers call, the
// addresses open an email and the links open in a new tab; a stored link
// that fails the check is left out, because it becomes an `href`.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import type {
  BuildingContact,
  BuildingNotes,
} from './building-info.repository.server'
import { kindLabel, NOTE_KEYS, noteLabel } from './labels'
import { linkHost, parseLink } from './link'
import { telHref } from './phone'

const TextLink = createLink(Link)
const ButtonLink = createLink(Button)

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

interface Props {
  propertyId: string
  contacts: readonly BuildingContact[]
  notes: BuildingNotes | null
}

/** A stored link that passes the check, or undefined. */
function safeLink(link: string | null): string | undefined {
  return link === null ? undefined : parseLink(link)
}

function PhoneLine(props: { label?: string; phone: string }) {
  return (
    <Typography sx={{ fontSize: 14 }}>
      {props.label === undefined ? null : (
        <Box component="span" sx={{ fontWeight: 800 }}>
          {props.label}{' '}
        </Box>
      )}
      <Link href={telHref(props.phone)}>{props.phone}</Link>
    </Typography>
  )
}

function WebLink(props: { label: string; href: string }) {
  return (
    <Typography sx={{ fontSize: 14 }}>
      <Link href={props.href} target="_blank" rel="noopener noreferrer">
        {props.label} {linkHost(props.href)}
      </Link>
    </Typography>
  )
}

function Contact(props: { propertyId: string; contact: BuildingContact }) {
  const { contact } = props
  const kind = kindLabel[contact.kind]()
  const title = contact.name ?? kind
  const website = safeLink(contact.websiteUrl)
  const fault = safeLink(contact.faultReportUrl)
  return (
    <Box
      component="li"
      sx={{
        px: 2,
        py: 1.5,
        '& + &': { borderTop: `1px solid ${roles.line.divider}` },
      }}
    >
      <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-start' }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 900 }}>
            {title}
          </Typography>
          {contact.name === null ? null : (
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', fontWeight: 800 }}
            >
              {kind}
            </Typography>
          )}
        </Box>
        <TextLink
          to="/properties/$propertyId/building/contacts/$contactId"
          params={{ propertyId: props.propertyId, contactId: contact.id }}
          aria-label={m.building_edit_contact({ name: title })}
          sx={{
            minHeight: 44,
            minWidth: 44,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            fontWeight: 800,
          }}
        >
          {m.building_edit()}
        </TextLink>
      </Stack>
      <Stack sx={{ gap: 0.25, mt: 0.25 }}>
        {contact.onCallPhone === null ? null : (
          <PhoneLine label={m.building_on_call()} phone={contact.onCallPhone} />
        )}
        {contact.phone === null ? null : <PhoneLine phone={contact.phone} />}
        {contact.email === null ? null : (
          <Typography sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>
            <Link href={`mailto:${contact.email}`}>{contact.email}</Link>
          </Typography>
        )}
        {website === undefined ? null : (
          <WebLink label={m.building_website_link()} href={website} />
        )}
        {fault === undefined ? null : (
          <WebLink label={m.building_fault_link()} href={fault} />
        )}
      </Stack>
    </Box>
  )
}

export function BuildingInfo(props: Props) {
  const { propertyId, contacts, notes } = props
  const written = NOTE_KEYS.filter((key) => notes?.[key] != null)
  const empty = contacts.length === 0 && written.length === 0
  return (
    <Stack
      component="section"
      aria-labelledby="building-title"
      sx={{ gap: 0.75 }}
    >
      <Typography
        id="building-title"
        variant="h3"
        component="h2"
        sx={{
          fontSize: 15,
          minHeight: 44,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {m.building_page_title()}
      </Typography>
      {empty ? (
        <Typography
          sx={{ ...card, px: 2, py: 1.75, fontSize: 14, fontWeight: 800 }}
        >
          {m.building_card_empty()}
        </Typography>
      ) : null}
      {contacts.length === 0 ? null : (
        <Box
          component="ul"
          sx={{ ...card, m: 0, p: 0, listStyle: 'none', overflow: 'hidden' }}
        >
          {contacts.map((contact) => (
            <Contact
              key={contact.id}
              propertyId={propertyId}
              contact={contact}
            />
          ))}
        </Box>
      )}
      {written.length === 0 ? null : (
        <Stack component="dl" sx={{ ...card, m: 0, px: 2, py: 1.5, gap: 1 }}>
          {written.map((key) => (
            <Box key={key}>
              <Typography
                component="dt"
                variant="body2"
                sx={{ color: 'text.secondary', fontWeight: 800 }}
              >
                {noteLabel[key]()}
              </Typography>
              <Typography
                component="dd"
                sx={{ m: 0, fontSize: 14, whiteSpace: 'pre-wrap' }}
              >
                {notes?.[key]}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        <ButtonLink
          to="/properties/$propertyId/building/contacts/new"
          params={{ propertyId }}
          variant="outlined"
          sx={{ minHeight: 48, borderRadius: 999 }}
        >
          {m.building_add_contact()}
        </ButtonLink>
        <ButtonLink
          to="/properties/$propertyId/building/notes"
          params={{ propertyId }}
          variant="outlined"
          sx={{ minHeight: 48, borderRadius: 999 }}
        >
          {written.length === 0
            ? m.building_notes_add()
            : m.building_notes_edit()}
        </ButtonLink>
      </Stack>
    </Stack>
  )
}
