// Applies an appearance to the open page without a reload (spec: "Choosing
// the appearance"): MUI switches the attribute on <html>, and the browser
// bar's colour follows.
import { useColorScheme } from '@mui/material/styles'
import { useCallback } from 'react'
import type { ColorScheme } from '#/lib/color-scheme'
import { applyThemeColor } from './theme-color'

export function useApplyColorScheme(): (scheme: ColorScheme) => void {
  const { setMode } = useColorScheme()
  return useCallback(
    (scheme: ColorScheme) => {
      setMode(scheme)
      applyThemeColor(scheme, document)
    },
    [setMode],
  )
}
