// The root of every page: a column centred in the window, as wide as the
// theme's column for the kind of page (spec: layout, "The content column on
// wide screens"). Below 600 px every column is wider than the window, so the
// phone layout is unchanged. Each page keeps its own padding inside it.
import type { Theme } from '@mui/material/styles'
import Stack, { type StackProps } from '@mui/material/Stack'
import type { ElementType } from 'react'
import { layout, type LayoutSizes } from '#/theme/theme'

type SxObject = Exclude<
  NonNullable<StackProps['sx']>,
  readonly unknown[] | ((theme: Theme) => unknown)
>

export type PageWidth = keyof LayoutSizes['column']

/** `component="form"` makes the page a form, as on Stack. */
export function Page<C extends ElementType = 'div'>({
  width,
  sx,
  ...rest
}: { width: PageWidth; sx?: SxObject; component?: C } & Omit<
  StackProps<C>,
  'width' | 'sx' | 'component'
>) {
  return (
    <Stack
      {...rest}
      sx={[
        {
          minHeight: '100dvh',
          width: '100%',
          // A wide page is a flat's column below `lg` and fills a computer's
          // screen from there.
          maxWidth:
            width === 'wide'
              ? { xs: layout.column.page, lg: layout.column.wide }
              : layout.column[width],
          // Beside a flat's menu the page starts at the menu (FlatFrame).
          ml: 'var(--page-margin-left, auto)',
          mr: 'auto',
        },
        sx ?? {},
      ]}
    />
  )
}
