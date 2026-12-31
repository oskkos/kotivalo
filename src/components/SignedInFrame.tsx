import Box from '@mui/material/Box'
import { useLocation } from '@tanstack/react-router'
import { useEffect } from 'react'
import type { ColorScheme } from '#/lib/color-scheme'
import type { ReactNode } from 'react'
import { SideNav } from '#/components/SideNav'
import { NewsContext } from '#/components/use-news'
import { useApplyColorScheme } from '#/theme/use-color-scheme-choice'

// The account's appearance wins over this device's (spec: "Choosing the
// appearance"): after a sign-in here, or a choice made on another device,
// the cookie was put back by getSignedInUser(), and the page follows it.
// From 900 px the side navigation sits beside every page but the welcome
// and acceptance pages (spec: "The side navigation on wide screens"); CSS
// hides it below.
export function SignedInFrame({
  colorScheme,
  hasNews,
  children,
}: {
  colorScheme: ColorScheme
  /** Something new for the dot on Account. */
  hasNews: boolean
  children: ReactNode
}) {
  const pathname = useLocation({ select: (location) => location.pathname })
  const applyColorScheme = useApplyColorScheme()
  useEffect(() => {
    applyColorScheme(colorScheme)
  }, [applyColorScheme, colorScheme])
  if (pathname === '/welcome' || pathname === '/accept-terms') {
    return children
  }
  return (
    <NewsContext value={hasNews}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
        <SideNav pathname={pathname} />
        <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      </Box>
    </NewsContext>
  )
}
