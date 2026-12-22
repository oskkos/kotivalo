// Shown once on the Tenancy page after a new tenant is saved on a flat that has
// never had a charge (openspec: tenancies, "Pointing to the charges after
// adding a tenant"): the tenant is added, the charges come next.
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { card } from './TenancyCards'

const ButtonLink = createLink(Button)

export function ChargesNextCard(props: { propertyId: string }) {
  return (
    <Stack
      component="section"
      aria-labelledby="charges-next-title"
      sx={{
        ...card,
        bgcolor: 'tint.lavender',
        border: `1px solid ${roles.line.card}`,
        gap: 1.25,
        px: 2.25,
        py: 2,
      }}
    >
      <Typography
        id="charges-next-title"
        component="h2"
        sx={{ fontSize: 16, fontWeight: 900 }}
      >
        {m.tenancy_charges_next_title()}
      </Typography>
      <Typography variant="body2">{m.tenancy_charges_next_text()}</Typography>
      <ButtonLink
        to="/properties/$propertyId/amounts"
        params={{ propertyId: props.propertyId }}
        sx={{ minHeight: 48 }}
      >
        {m.tenancy_charges_next_amounts()}
      </ButtonLink>
      <ButtonLink
        to="/properties/$propertyId/usage-charges"
        params={{ propertyId: props.propertyId }}
        variant="outlined"
        sx={{ minHeight: 48 }}
      >
        {m.tenancy_charges_next_usage()}
      </ButtonLink>
    </Stack>
  )
}
