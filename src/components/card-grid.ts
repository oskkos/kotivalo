// The columns of a grid of cards: one on a phone, and from 600 px as many of
// at least 300 px as fit (spec: layout, "The flats grid on wide screens"):
// two in a tablet's window and three in a laptop's. Used by the flats list
// and the year summary's flat cards.
export const cardGridColumns = {
  xs: 'minmax(0, 1fr)',
  sm: 'repeat(auto-fill, minmax(300px, 1fr))',
} as const
