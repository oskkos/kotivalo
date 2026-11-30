// The root of every page: a column centred in the window, as wide as the
// theme's column for the kind of page (spec: layout, "The content column on
// wide screens"). Below 600 px every column is wider than the window, so the
// phone layout is unchanged. Each page keeps its own padding inside it.
import type { Theme } from '@mui/material/styles'
import Stack, { type StackProps } from '@mui/material/Stack'
import type { LayoutSizes } from '#/theme/theme'

type SxObject = Exclude<
  NonNullable<StackProps['sx']>,
  readonly unknown[] | ((theme: Theme) => unknown)
>

export type PageWidth = keyof LayoutSizes['column']

export function Page({
  width,
  sx,
  ...rest
}: { width: PageWidth; sx?: SxObject } & Omit<StackProps, 'width' | 'sx'>) {
  return (
    <Stack
      {...rest}
      sx={[
        (theme) => ({
          minHeight: '100dvh',
          width: '100%',
          maxWidth: theme.layout.column[width],
          mx: 'auto',
        }),
        sx ?? {},
      ]}
    />
  )
}
