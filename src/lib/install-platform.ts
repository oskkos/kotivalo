// What kind of device the page runs on, from the user agent, for the install
// offers (spec: "How Kotivalo can be installed on a device"). User-agent
// sniffing is crude; a wrong guess is an offer that doesn't fit, which the
// user can close.

export type InstallPlatform = 'ios' | 'android' | 'computer'

export interface DeviceKind {
  platform: InstallPlatform
  /** iOS only: the page is open in a browser inside another app. */
  inAppBrowser: boolean
}

// Apps that open links in their own web view. Gmail and Outlook have no
// `Safari/` token, which is checked separately.
const IN_APP_MARKERS =
  /FBAN|FBAV|FB_IAB|Instagram|GSA\/|Line\/|Twitter|LinkedInApp|Snapchat|MicroMessenger/

export function platformOf(
  userAgent: string,
  maxTouchPoints: number,
): DeviceKind {
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) ||
    // An iPad in desktop mode says it is a Mac, but a Mac has no touch screen.
    (userAgent.includes('Macintosh') && maxTouchPoints > 1)
  if (ios) {
    const inAppBrowser =
      !userAgent.includes('Safari/') || IN_APP_MARKERS.test(userAgent)
    return { platform: 'ios', inAppBrowser }
  }
  if (userAgent.includes('Android')) {
    return { platform: 'android', inAppBrowser: false }
  }
  return { platform: 'computer', inAppBrowser: false }
}
