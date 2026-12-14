import { describe, expect, it } from 'vitest'
import { platformOf } from './install-platform'

const UA = {
  safariIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  safariIpadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  chromeIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  facebook:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.0.0;FBBV/1;FBDV/iPhone15,2]',
  facebookWithSafariToken:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari/604.1 [FBAN/FBIOS;FBAV/480.0.0.0.0]',
  instagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0.0 (iPhone15,2)',
  googleApp:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/330.0.0 Mobile/15E148 Safari/604.1',
  gmail:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  firefoxAndroid:
    'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0',
  samsungAndroid:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  firefoxWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  chromeMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}

describe('How Kotivalo can be installed on a device', () => {
  it.each([
    ['Safari on an iPhone', UA.safariIphone, 5, 'ios', false],
    ['Chrome on an iPhone', UA.chromeIos, 5, 'ios', false],
    ['an iPad in desktop mode', UA.safariIpadDesktop, 5, 'ios', false],
    ['Facebook', UA.facebook, 5, 'ios', true],
    [
      'Facebook with a Safari token',
      UA.facebookWithSafariToken,
      5,
      'ios',
      true,
    ],
    ['Instagram', UA.instagram, 5, 'ios', true],
    ['the Google app', UA.googleApp, 5, 'ios', true],
    ['Gmail', UA.gmail, 5, 'ios', true],
    ['Chrome on Android', UA.chromeAndroid, 5, 'android', false],
    ['Firefox on Android', UA.firefoxAndroid, 5, 'android', false],
    ['Samsung Internet', UA.samsungAndroid, 5, 'android', false],
    ['Chrome on Windows', UA.chromeWindows, 0, 'computer', false],
    ['Edge on Windows', UA.edgeWindows, 0, 'computer', false],
    ['Firefox on Windows', UA.firefoxWindows, 0, 'computer', false],
    ['Safari on a Mac', UA.safariMac, 0, 'computer', false],
    ['Chrome on a Mac', UA.chromeMac, 0, 'computer', false],
    // A Mac with a touch bar or a Windows touch screen reports 0 or 1.
    ['a Mac with one touch point', UA.safariMac, 1, 'computer', false],
  ] as const)('%s', (_name, userAgent, touchPoints, platform, inApp) => {
    expect(platformOf(userAgent, touchPoints)).toEqual({
      platform,
      inAppBrowser: inApp,
    })
  })
})
