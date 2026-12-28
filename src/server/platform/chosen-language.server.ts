// `?language=sv` in an address: a language chosen at kotivalo.app or in the
// demo comes along to the other, whose cookies are its own, and an invitation
// opens in the email's language (spec: "Choosing
// the language before sign-in"). Kept in the language cookie, and the same
// address opens without the parameter. It never changes an account's language.
import { LANGUAGE_PARAMETER } from '#/lib/language-link'
import { cookieMaxAge, cookieName, isLocale } from '#/paraglide/runtime.js'

export async function withChosenLanguage(
  request: Request,
  app: (request: Request) => Promise<Response>,
): Promise<Response> {
  const url = new URL(request.url)
  const language = url.searchParams.get(LANGUAGE_PARAMETER)
  if (request.method !== 'GET' || !isLocale(language)) {
    return app(request)
  }
  url.searchParams.delete(LANGUAGE_PARAMETER)
  const secure = url.protocol === 'https:' ? '; Secure' : ''
  return new Response(null, {
    status: 302,
    headers: {
      // The whole address: a path that starts with `//` would name a host.
      Location: url.href,
      'Cache-Control': 'no-store',
      'Set-Cookie': `${cookieName}=${language}; Path=/; Max-Age=${String(cookieMaxAge)}; SameSite=Lax${secure}`,
    },
  })
}
