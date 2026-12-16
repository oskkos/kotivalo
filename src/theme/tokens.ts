// Kotivalo's colors (CONCEPT.md §2) and the shades the design canvas uses
// around them. Components get these through the MUI theme (theme.ts); use
// a token here only where the theme has no slot for it.
export const colors = {
  // Brand
  plum: '#2B1B3D', // primary, text
  yellow: '#FFB020', // accent
  cream: '#FFF7EA', // background
  lavender: '#CDBEDD', // secondary

  // Text
  plumMuted: '#5A4A6B', // secondary text
  plumSubtle: '#6B5B7B', // inactive navigation
  // The canvas uses #8C7D9C (3.8:1 on white); darkened to reach 4.5:1 on
  // cream and white.
  placeholder: '#7A6B8A',
  onPlumMuted: '#E9DDF2', // secondary text on plum
  onPlumTint: '#493A55', // chips on plum: cream at 14 % over plum

  // Errors (Design canvas: SignInErrors). Always with an icon and text, never
  // colour alone.
  error: '#B42318', // error text and icons
  errorSurface: '#FBE9E7', // error alerts
  errorBorder: '#E7B4AE',

  // Surfaces and tints
  white: '#FFFFFF',
  yellowTint: '#FFF0CC', // paid chips, hints
  yellowBorder: '#F2D58A', // invitation cards on the yellow tint
  lavenderTint: '#F1EAF6', // expense icons, notes
  greenTint: '#E3F4E4', // let and active chips
  lateTint: '#FFDCD2', // late rent chips, with an icon and text
  lateBorder: '#E8A390', // the rent card while the rent is late
  sand: '#F1E6D3', // segmented control track, pressed icon button

  // Lines
  cardBorder: '#EFE3CF',
  controlBorder: '#E6D8C2', // outlined buttons and chips, icon buttons: their text or icon identifies them
  fieldBorder: '#998872', // form fields: 3:1 on white and cream
  divider: '#F3EADB',
  dashed: '#B9A9C9', // empty states, "attach receipt"
  switchTrack: '#9484A3', // 3:1 on white and cream

  // The categories of the statistics' income and costs: 3:1 on white, and
  // neighbours in a bar told apart also with a colour vision deficiency.
  chartOtherIncome: '#008A17',
  chartMaintenanceCharge: '#257DE0',
  chartFinancingCharges: '#D4580F',
  chartUsageCharges: '#008F75',
  chartAnnualRepairs: '#6A4CE2',
  chartImprovements: '#A87400',
  chartOtherCosts: '#D6457F',
} as const

// The dark scheme (spec: "Following the device's dark mode"), by role rather
// than by brand colour: plum is the text, the header card and the button in
// the light scheme, and each of them needs its own dark value. The theme maps
// these onto the palette roles; components use the roles, not these tokens.
export const darkColors = {
  background: '#1A1024', // the page: deep plum
  paper: '#2B1B3D', // cards, sheets, the bottom bar
  text: '#FFF7EA', // cream
  textMuted: '#D4C6E2', // secondary text
  textSubtle: '#B7A7C9', // inactive navigation
  placeholder: '#A898BA',

  // Primary buttons: lavender with plum text, because a plum button would
  // vanish on a plum page.
  primary: colors.lavender,
  onPrimary: colors.plum,

  // The header cards that are plum in the light scheme, a step lighter than
  // the cards.
  hero: '#3D2A55',
  onHero: colors.cream,
  onHeroMuted: '#E9DDF2',
  onHeroTint: '#55406F',

  yellowTint: '#4A3A1C',
  lavenderTint: '#3A2950',
  greenTint: '#1E3A2B',
  lateTint: '#5A2A26',
  sand: '#3A2950',

  cardBorder: '#45335C',
  fieldBorder: '#8E7BA6', // form fields: 3:1 on the cards and the page
  controlBorder: '#8E7BA6',
  divider: '#3A2950',
  dashed: '#7E6A96',
  lateBorder: '#A8584A',
  yellowBorder: '#8A6A2A',
  switchTrack: '#7E6A96', // 3:1 on the card and the page

  error: '#FF9B8C',
  errorSurface: '#45202A',
  errorBorder: '#8A4048',

  // The statistics' categories: 3:1 on the card.
  chartOtherIncome: '#0AAC23',
  chartMaintenanceCharge: '#338CED',
  chartFinancingCharges: '#E76624',
  chartUsageCharges: '#00A888',
  chartAnnualRepairs: '#9887EF',
  chartImprovements: '#D28E05',
  chartOtherCosts: '#E24D8B',
} as const

export const shadows = {
  menu: '0 12px 32px rgba(43,27,61,0.18)',
  knob: '0 1px 3px rgba(43,27,61,0.3)',
} as const

/** Corner radii from the design canvas, in px. */
export const radii = {
  input: 14,
  tile: 16, // small cards and notes
  menu: 18,
  card: 20,
  hero: 28, // the plum header cards, bottom sheets
  pill: 999, // buttons, chips, segmented control
} as const

export const fontFamily = "'Nunito Variable', 'Segoe UI', system-ui, sans-serif"
