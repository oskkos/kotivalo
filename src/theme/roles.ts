// The palette roles as CSS variables, for the places a colour sits inside a
// string (`1px solid ${roles.line.card}`) or an object value. They resolve to
// the light or the dark value, whichever scheme the page is in. In `sx`, a
// palette path (`bgcolor: 'tint.yellow'`) does the same for a plain colour.
// `roles.test.ts` checks every one against the theme's own variables.
const variable = (path: string) => `var(--mui-palette-${path})`

export const roles = {
  text: {
    primary: variable('text-primary'),
    secondary: variable('text-secondary'),
    subtle: variable('text-subtle'),
    disabled: variable('text-disabled'),
  },
  background: {
    default: variable('background-default'),
    paper: variable('background-paper'),
  },
  primary: {
    main: variable('primary-main'),
    contrastText: variable('primary-contrastText'),
  },
  secondary: { main: variable('secondary-main') },
  accent: {
    main: variable('accent-main'),
    contrastText: variable('accent-contrastText'),
  },
  hero: {
    main: variable('hero-main'),
    contrastText: variable('hero-contrastText'),
    muted: variable('hero-muted'),
    tint: variable('hero-tint'),
  },
  tint: {
    yellow: variable('tint-yellow'),
    lavender: variable('tint-lavender'),
    green: variable('tint-green'),
    late: variable('tint-late'),
    sand: variable('tint-sand'),
  },
  line: {
    card: variable('line-card'),
    field: variable('line-field'),
    control: variable('line-control'),
    divider: variable('line-divider'),
    dashed: variable('line-dashed'),
    late: variable('line-late'),
    yellow: variable('line-yellow'),
    switchTrack: variable('line-switchTrack'),
  },
  chart: {
    otherIncome: variable('chart-otherIncome'),
    maintenanceCharge: variable('chart-maintenanceCharge'),
    financingCharges: variable('chart-financingCharges'),
    usageCharges: variable('chart-usageCharges'),
    annualRepairs: variable('chart-annualRepairs'),
    improvements: variable('chart-improvements'),
    otherCosts: variable('chart-otherCosts'),
  },
  error: {
    main: variable('error-main'),
    light: variable('error-light'),
    border: variable('error-border'),
  },
} as const
