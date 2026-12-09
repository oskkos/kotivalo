// The push services a subscription may point to. The scheduled run POSTs to
// the endpoint a signed-in user stored, so an unchecked endpoint would let a
// user make the Worker request any address (SSRF). Only the vendors' own
// services are accepted (openspec: reminders, "Push services are known").

/** The host of each vendor's push service; a subdomain of it is accepted. */
export const PUSH_SERVICE_HOSTS = [
  // Chrome, Edge on Android, Samsung Internet
  'fcm.googleapis.com',
  // Firefox
  'updates.push.services.mozilla.com',
  // Safari, iOS and macOS
  'web.push.apple.com',
  // Edge on Windows
  'notify.windows.com',
] as const

/**
 * The push service's origin when the endpoint is a known one, otherwise
 * `undefined`: `https:`, no port, no credentials, and a host that is or is a
 * subdomain of a known host.
 */
export function pushServiceOf(endpoint: string): string | undefined {
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return undefined
  }
  if (
    url.protocol !== 'https:' ||
    url.port !== '' ||
    url.username !== '' ||
    url.password !== ''
  ) {
    return undefined
  }
  const host = url.hostname
  const known = PUSH_SERVICE_HOSTS.some(
    (service) => host === service || host.endsWith(`.${service}`),
  )
  return known ? url.origin : undefined
}
