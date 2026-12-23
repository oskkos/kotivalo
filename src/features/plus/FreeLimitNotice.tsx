// The new flat page of a user at the free tier's flat limit: why there is no
// form, and the way back (openspec: plus, "The free tier's flat limit").
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link } from '@tanstack/react-router'
import { Page } from '#/components/Page'
import { PlusLine } from '#/components/PlusMark'
import { m } from '#/paraglide/messages.js'

export function FreeLimitNotice(props: {
  /** Plus is sold here: show the way to the purchase page. */
  forSale: boolean
}) {
  return (
    <Page width="form">
      <Stack component="main" sx={{ gap: 1.5, px: 2.5, py: 6 }}>
        <Typography variant="h1">{m.plus_free_limit_title()}</Typography>
        <Typography>{m.plus_free_limit_text()}</Typography>
        <Typography color="text.secondary">
          {m.plus_free_limit_not_counted()}
        </Typography>
        <PlusLine variant="body1">{m.plus_free_limit_plus()}</PlusLine>
        {props.forSale ? (
          <Button component={Link} to="/plus" sx={{ mt: 2 }}>
            {m.plus_learn_more()}
          </Button>
        ) : null}
        <Button
          component={Link}
          to="/"
          variant="outlined"
          sx={{ alignSelf: 'flex-start', mt: 1 }}
        >
          {m.property_back_to_list()}
        </Button>
      </Stack>
    </Page>
  )
}
