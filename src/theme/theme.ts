// The MUI theme: Kotivalo's brand (CONCEPT.md §2) and the component styles of
// the design canvas, with MUI's own component text in the user's language.
import {
  createTheme,
  type Theme,
  type ThemeOptions,
} from '@mui/material/styles'
import { enUS, fiFI, svSE } from '@mui/material/locale'
import type { Locale } from '#/paraglide/runtime.js'
import { colors, darkColors, fontFamily, radii, shadows } from './tokens'

// The palette roles, each with a light and a dark value (spec: "Colours come
// from the colour scheme"). Components use these, not the brand colours.
export interface HeroColors {
  /** The header card's background (plum in the light scheme). */
  main: string
  /** Text on it. */
  contrastText: string
  /** Secondary text on it. */
  muted: string
  /** Chips on it. */
  tint: string
}
export interface TintColors {
  yellow: string
  lavender: string
  green: string
  late: string
  sand: string
}
export interface LineColors {
  card: string
  field: string
  control: string
  divider: string
  dashed: string
  late: string
  yellow: string
  switchTrack: string
}
/** The categories of the statistics' income and costs; rent is `primary`. */
export interface ChartColors {
  otherIncome: string
  maintenanceCharge: string
  financingCharges: string
  usageCharges: string
  annualRepairs: string
  improvements: string
  otherCosts: string
}

/** The widths of the page column and of the side navigation, in px. */
export interface LayoutSizes {
  column: {
    /** Forms, dialogs, the account page, sign-in and the welcome page. */
    form: number
    /** A flat's pages, the year summary and a flat's form 7H page. */
    page: number
    /** The flats list, and the details page with its actions panel. */
    list: number
    /** A page that fills a computer's screen: `page` below `lg`, this from
     * `lg` (`<Page width="wide">`). */
    wide: number
  }
  /** The side navigation rail on wide screens. */
  sideNav: number
  /** The menu of a flat's pages beside them, from `lg`. */
  flatMenu: number
}

declare module '@mui/material/styles' {
  interface Theme {
    layout: LayoutSizes
  }
  interface ThemeOptions {
    layout?: LayoutSizes
  }
  interface Palette {
    accent: Palette['primary']
    hero: HeroColors
    tint: TintColors
    line: LineColors
    chart: ChartColors
  }
  interface PaletteOptions {
    accent?: PaletteOptions['primary']
    hero?: HeroColors
    tint?: TintColors
    line?: LineColors
    chart?: ChartColors
  }
  interface TypeText {
    /** Inactive navigation. */
    subtle: string
  }
  interface PaletteColor {
    /** The border of an alert in this colour. */
    border?: string
  }
  interface SimplePaletteColorOptions {
    border?: string
  }
}
declare module '@mui/material/Button' {
  interface ButtonPropsColorOverrides {
    accent: true
  }
}
declare module '@mui/material/Fab' {
  interface FabPropsColorOverrides {
    accent: true
  }
}
declare module '@mui/material/Chip' {
  interface ChipPropsColorOverrides {
    accent: true
  }
}

/** The smallest touch target, in px (WCAG 2.5.5, Apple HIG). */
export const TOUCH_TARGET = 44

// Custom palette colors are not augmented by createTheme: dark and light are
// derived here so components that use them (Fab, Button) get every shade.
const { augmentColor } = createTheme().palette

const lightPalette = {
  primary: { main: colors.plum, contrastText: colors.cream },
  secondary: { main: colors.lavender, contrastText: colors.plum },
  accent: augmentColor({
    color: {
      main: colors.yellow,
      light: colors.yellowTint,
      contrastText: colors.plum,
    },
    name: 'accent',
  }),
  error: {
    ...augmentColor({
      color: {
        main: colors.error,
        light: colors.errorSurface,
        contrastText: colors.white,
      },
      name: 'error',
    }),
    border: colors.errorBorder,
  },
  text: {
    primary: colors.plum,
    secondary: colors.plumMuted,
    subtle: colors.plumSubtle,
    disabled: colors.placeholder,
  },
  background: { default: colors.cream, paper: colors.white },
  divider: colors.divider,
  hero: {
    main: colors.plum,
    contrastText: colors.cream,
    muted: colors.onPlumMuted,
    tint: colors.onPlumTint,
  },
  tint: {
    yellow: colors.yellowTint,
    lavender: colors.lavenderTint,
    green: colors.greenTint,
    late: colors.lateTint,
    sand: colors.sand,
  },
  line: {
    card: colors.cardBorder,
    field: colors.fieldBorder,
    control: colors.controlBorder,
    divider: colors.divider,
    dashed: colors.dashed,
    late: colors.lateBorder,
    yellow: colors.yellowBorder,
    switchTrack: colors.switchTrack,
  },
  chart: {
    otherIncome: colors.chartOtherIncome,
    maintenanceCharge: colors.chartMaintenanceCharge,
    financingCharges: colors.chartFinancingCharges,
    usageCharges: colors.chartUsageCharges,
    annualRepairs: colors.chartAnnualRepairs,
    improvements: colors.chartImprovements,
    otherCosts: colors.chartOtherCosts,
  },
} satisfies ThemeOptions['palette']

const darkPalette = {
  primary: { main: darkColors.primary, contrastText: darkColors.onPrimary },
  secondary: { main: colors.lavender, contrastText: colors.plum },
  accent: augmentColor({
    color: {
      main: colors.yellow,
      light: darkColors.yellowTint,
      contrastText: colors.plum,
    },
    name: 'accent',
  }),
  error: {
    ...augmentColor({
      color: {
        main: darkColors.error,
        light: darkColors.errorSurface,
        contrastText: darkColors.background,
      },
      name: 'error',
    }),
    border: darkColors.errorBorder,
  },
  text: {
    primary: darkColors.text,
    secondary: darkColors.textMuted,
    subtle: darkColors.textSubtle,
    disabled: darkColors.placeholder,
  },
  background: { default: darkColors.background, paper: darkColors.paper },
  divider: darkColors.divider,
  hero: {
    main: darkColors.hero,
    contrastText: darkColors.onHero,
    muted: darkColors.onHeroMuted,
    tint: darkColors.onHeroTint,
  },
  tint: {
    yellow: darkColors.yellowTint,
    lavender: darkColors.lavenderTint,
    green: darkColors.greenTint,
    late: darkColors.lateTint,
    sand: darkColors.sand,
  },
  line: {
    card: darkColors.cardBorder,
    field: darkColors.fieldBorder,
    control: darkColors.controlBorder,
    divider: darkColors.divider,
    dashed: darkColors.dashed,
    late: darkColors.lateBorder,
    yellow: darkColors.yellowBorder,
    switchTrack: darkColors.switchTrack,
  },
  chart: {
    otherIncome: darkColors.chartOtherIncome,
    maintenanceCharge: darkColors.chartMaintenanceCharge,
    financingCharges: darkColors.chartFinancingCharges,
    usageCharges: darkColors.chartUsageCharges,
    annualRepairs: darkColors.chartAnnualRepairs,
    improvements: darkColors.chartImprovements,
    otherCosts: darkColors.chartOtherCosts,
  },
} satisfies ThemeOptions['palette']

/** The widths, also on the theme as `theme.layout`. Components that are
 * rendered without a ThemeProvider in tests import them from here. */
export const layout: LayoutSizes = {
  column: { form: 560, page: 720, list: 1040, wide: 1600 },
  sideNav: 104,
  flatMenu: 240,
}

const options: ThemeOptions = {
  // MUI's defaults, stated where the widths are: `sm` is where the content
  // column starts, `md` where the side navigation replaces the bottom bar.
  breakpoints: { values: { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536 } },
  layout,
  // One server-rendered page serves both schemes: the colours are CSS
  // variables, and the attribute on <html> picks the set.
  cssVariables: { colorSchemeSelector: 'data-color-scheme' },
  colorSchemes: {
    light: { palette: lightPalette },
    dark: { palette: darkPalette },
  },

  // Weights: 700 for body text, 800 for labels and buttons, 900 for headings
  // and amounts. The canvas uses 600 once, in the logo tagline.
  typography: {
    fontFamily,
    fontWeightLight: 700,
    fontWeightRegular: 700,
    fontWeightMedium: 800,
    fontWeightBold: 900,
    h1: {
      fontSize: 30,
      fontWeight: 900,
      letterSpacing: '-0.02em',
      lineHeight: 1.1,
    },
    h2: {
      fontSize: 24,
      fontWeight: 900,
      letterSpacing: '-0.02em',
      lineHeight: 1.15,
    },
    h3: { fontSize: 17, fontWeight: 900, lineHeight: 1.3 },
    h4: { fontSize: 15, fontWeight: 800, lineHeight: 1.35 },
    subtitle1: { fontSize: 16, fontWeight: 900, lineHeight: 1.35 },
    subtitle2: { fontSize: 14, fontWeight: 800, lineHeight: 1.35 },
    body1: { fontSize: 15, fontWeight: 700, lineHeight: 1.45 },
    body2: { fontSize: 13, fontWeight: 700, lineHeight: 1.4 },
    caption: { fontSize: 12, fontWeight: 700, lineHeight: 1.35 },
    button: {
      fontSize: 15,
      fontWeight: 900,
      textTransform: 'none',
      letterSpacing: 0,
    },
    overline: {
      fontSize: 12,
      fontWeight: 800,
      textTransform: 'none',
      letterSpacing: 0,
    },
  },

  shape: { borderRadius: radii.input },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { WebkitFontSmoothing: 'antialiased' },
      },
    },

    MuiButton: {
      defaultProps: { disableElevation: true, variant: 'contained' },
      styleOverrides: {
        root: {
          borderRadius: radii.pill,
          minHeight: TOUCH_TARGET,
          paddingInline: 20,
          // A label that wraps (a long Swedish one) stays one block.
          lineHeight: 1.25,
        },
        sizeLarge: { minHeight: 56, fontSize: 17 },
        outlined: ({ theme }) => ({
          borderWidth: 1.5,
          borderColor: theme.vars.palette.line.control,
          backgroundColor: theme.vars.palette.background.paper,
          color: theme.vars.palette.text.primary,
        }),
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          minWidth: TOUCH_TARGET,
          minHeight: TOUCH_TARGET,
          color: theme.vars.palette.text.primary,
        }),
      },
    },
    MuiFab: {
      defaultProps: { color: 'accent' },
      styleOverrides: { root: { boxShadow: 'none' } },
    },

    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { rounded: { borderRadius: radii.card } },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: {
        root: ({ theme }) => ({ borderColor: theme.vars.palette.line.card }),
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: { padding: 14, '&:last-child': { paddingBottom: 14 } },
      },
    },

    MuiChip: {
      styleOverrides: {
        root: { borderRadius: radii.pill, fontSize: 12, fontWeight: 800 },
        clickable: { minHeight: TOUCH_TARGET, fontSize: 14, paddingInline: 6 },
        outlined: ({ theme }) => ({
          borderWidth: 1.5,
          borderColor: theme.vars.palette.line.control,
          backgroundColor: theme.vars.palette.background.paper,
        }),
      },
      variants: [
        {
          props: { color: 'accent' },
          style: ({ theme }) => ({
            backgroundColor: theme.vars.palette.tint.yellow,
            color: theme.vars.palette.text.primary,
          }),
        },
      ],
    },

    // Segmented control: a sand track with the selected option in yellow.
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.tint.sand,
          borderRadius: radii.pill,
          padding: 4,
          gap: 4,
        }),
        grouped: {
          border: 'none',
          borderRadius: `${String(radii.pill)}px !important`,
          margin: 0,
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          flex: 1,
          minHeight: TOUCH_TARGET,
          border: 'none',
          color: theme.vars.palette.text.primary,
          fontSize: 15,
          fontWeight: 900,
          // Yellow takes plum text in both schemes.
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: theme.vars.palette.accent.main,
            color: theme.vars.palette.accent.contrastText,
          },
        }),
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 48,
          borderRadius: radii.input,
          backgroundColor: theme.vars.palette.background.paper,
          fontSize: 16, // 16 px keeps iOS Safari from zooming in on focus
          fontWeight: 800,
          '& .MuiOutlinedInput-notchedOutline': {
            borderWidth: 1.5,
            borderColor: theme.vars.palette.line.field,
          },
        }),
      },
    },
    MuiInputBase: {
      styleOverrides: {
        // Full opacity: MUI's default 0.42 would drop below 4.5:1. MUI still
        // hides the placeholder (opacity 0 !important) under a resting label.
        input: ({ theme }) => ({
          '&::placeholder': {
            color: theme.vars.palette.text.disabled,
            opacity: 1,
          },
        }),
      },
    },
    // Field errors under the field (bold, error red); service errors as an
    // Alert with a tinted surface, plum text and a red icon.
    MuiFormHelperText: {
      styleOverrides: { root: { fontSize: 13, fontWeight: 800 } },
    },
    MuiAlert: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: radii.input,
          fontSize: 13,
          fontWeight: 700,
          variants: [
            {
              props: { severity: 'error', variant: 'standard' },
              style: {
                backgroundColor: theme.vars.palette.error.light,
                border: `1.5px solid ${theme.vars.palette.error.border ?? ''}`,
                color: theme.vars.palette.text.primary,
                '& .MuiAlert-icon': { color: theme.vars.palette.error.main },
              },
            },
          ],
        }),
      },
    },
    MuiAlertTitle: {
      styleOverrides: {
        root: { fontSize: 14, fontWeight: 900, marginBottom: 2 },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: ({ theme }) => ({
          fontWeight: 700,
          color: theme.vars.palette.text.secondary,
        }),
      },
    },

    MuiSwitch: {
      styleOverrides: {
        root: { width: 52, height: 32, padding: 0 },
        switchBase: ({ theme }) => ({
          padding: 3,
          '&.Mui-checked': {
            transform: 'translateX(20px)',
            color: theme.vars.palette.background.paper,
            '& + .MuiSwitch-track': {
              backgroundColor: theme.vars.palette.primary.main,
              opacity: 1,
            },
          },
        }),
        thumb: { width: 26, height: 26, boxShadow: shadows.knob },
        track: ({ theme }) => ({
          borderRadius: 16,
          backgroundColor: theme.vars.palette.line.switchTrack,
          opacity: 1,
        }),
      },
    },

    MuiMenu: {
      styleOverrides: {
        paper: ({ theme }) => ({
          borderRadius: radii.menu,
          border: `1px solid ${theme.vars.palette.line.card}`,
          boxShadow: shadows.menu,
        }),
        list: { padding: 6 },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          minHeight: 48,
          borderRadius: 12,
          fontSize: 15,
          fontWeight: 800,
          gap: 12,
        },
      },
    },

    // Dialogs are at most as wide as a form column.
    MuiDialog: {
      styleOverrides: {
        // A full-screen dialog (the image viewer) keeps the whole window.
        paper: ({ ownerState }) =>
          ownerState.fullScreen ? {} : { maxWidth: layout.column.form },
      },
    },

    // Bottom sheets.
    MuiDrawer: {
      styleOverrides: {
        // A bottom sheet is a dialog: at most a form column, centred, with
        // rounded top corners. MUI 9 reads no `anchorBottom` key for the
        // paper, so the anchor is checked here.
        paper: ({ ownerState }) =>
          ownerState.anchor === 'bottom'
            ? {
                maxWidth: layout.column.form,
                marginInline: 'auto',
                borderTopLeftRadius: radii.hero,
                borderTopRightRadius: radii.hero,
              }
            : {},
      },
    },

    MuiBottomNavigation: {
      styleOverrides: {
        root: ({ theme }) => ({
          height: 'auto',
          backgroundColor: theme.vars.palette.background.paper,
          borderTop: `1px solid ${theme.vars.palette.line.card}`,
          // Room for the iPhone home indicator (the canvas draws it as 26 px).
          padding: '8px 8px calc(8px + env(safe-area-inset-bottom))',
        }),
      },
    },
    MuiBottomNavigationAction: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 52,
          minWidth: 0,
          color: theme.vars.palette.text.subtle,
          '&.Mui-selected': { color: theme.vars.palette.text.primary },
        }),
        label: {
          fontSize: 12,
          fontWeight: 800,
          '&.Mui-selected': { fontSize: 12, fontWeight: 900 },
        },
      },
    },
  },
}

// MUI's own component text (pagination, autocomplete, …) per language.
const MUI_LOCALES = { fi: fiFI, sv: svSE, en: enUS } satisfies Record<
  Locale,
  object
>

const themes = Object.fromEntries(
  Object.entries(MUI_LOCALES).map(([locale, muiLocale]) => [
    locale,
    createTheme(options, muiLocale),
  ]),
) as Record<Locale, Theme>

/** The theme for a language. */
export function themeFor(locale: Locale): Theme {
  return themes[locale]
}
