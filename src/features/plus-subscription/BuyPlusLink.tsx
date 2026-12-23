// The way to the purchase page from the account page's card, on its plum
// surface. The caller shows it only where Plus is sold.
import Button from '@mui/material/Button'
import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages.js'

export function BuyPlusLink() {
  return (
    <Button
      component={Link}
      to="/plus"
      color="accent"
      sx={{ alignSelf: 'stretch', mt: 1 }}
    >
      {m.plus_buy()}
    </Button>
  )
}
