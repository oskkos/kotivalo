// The appearance the page is rendered in: the cookie on the server, the same
// cookie in the browser, so a client navigation needs no round trip (spec:
// "No flash of the wrong colour scheme").
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { colorSchemeFromCookies, type ColorScheme } from './color-scheme'

export const renderedColorScheme: () => ColorScheme = createIsomorphicFn()
  .server(() => colorSchemeFromCookies(getRequestHeader('cookie') ?? ''))
  .client(() => colorSchemeFromCookies(document.cookie))
