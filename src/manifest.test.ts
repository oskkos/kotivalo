import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import fi from '../messages/fi.json'
import { colors } from './theme/tokens'

interface Manifest {
  start_url: string
  display: string
  theme_color: string
  background_color: string
  description: string
  lang: string
  icons: { src: string; sizes: string; type: string; purpose: string }[]
  screenshots: {
    src: string
    sizes: string
    type: string
    form_factor: string
    label: string
  }[]
}

const publicFile = (path: string) =>
  readFileSync(new URL(`../public${path}`, import.meta.url))

const manifest = JSON.parse(
  publicFile('/manifest.webmanifest').toString('utf8'),
) as Manifest

/** Width and height from a PNG's IHDR chunk. */
function pngSize(bytes: Buffer): string {
  return `${String(bytes.readUInt32BE(16))}x${String(bytes.readUInt32BE(20))}`
}

describe('Web app manifest', () => {
  test('opens the app full screen at the home page', () => {
    expect(manifest.start_url).toBe('/')
    expect(manifest.display).toBe('standalone')
  })

  test('uses the theme colours: cream bars and a plum splash', () => {
    expect(manifest.theme_color).toBe(colors.cream)
    expect(manifest.background_color).toBe(colors.plum)
  })

  test('has 192 and 512 px icons and a maskable one', () => {
    expect(
      manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`),
    ).toEqual(['192x192 any', '512x512 any', '512x512 maskable'])
  })

  test('lists icons that exist in their stated size', () => {
    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png')
      expect(pngSize(publicFile(icon.src))).toBe(icon.sizes)
    }
    expect(pngSize(publicFile('/icons/apple-touch-icon.png'))).toBe('180x180')
  })
})

describe('Screenshots and a description for the install dialog', () => {
  const shots = (formFactor: string) =>
    manifest.screenshots.filter((shot) => shot.form_factor === formFactor)

  test("A screenshot's size matches the manifest", () => {
    expect(manifest.screenshots.length).toBeGreaterThan(0)
    for (const shot of manifest.screenshots) {
      expect(shot.type).toBe('image/png')
      expect(pngSize(publicFile(shot.src))).toBe(shot.sizes)
    }
  })

  test('has phone screenshots at 390 x 844 and a desktop one at 1280 x 800', () => {
    expect(shots('narrow').length).toBeGreaterThan(0)
    expect(shots('wide').length).toBeGreaterThan(0)
    // Phones are drawn at twice the viewport.
    for (const shot of shots('narrow')) {
      expect(shot.sizes).toBe('780x1688')
    }
    for (const shot of shots('wide')) {
      expect(shot.sizes).toBe('1280x800')
    }
  })

  test('describes each screenshot, in Finnish, for screen readers', () => {
    expect(manifest.lang).toBe('fi')
    // Finnish: it opens with the app's Finnish tagline.
    expect(manifest.description.startsWith(`${fi.app_tagline}.`)).toBe(true)
    expect(manifest.description).toMatch(/Kotivalo/)
    for (const shot of manifest.screenshots) {
      expect(shot.label.length).toBeGreaterThan(0)
    }
    expect(new Set(manifest.screenshots.map((s) => s.src)).size).toBe(
      manifest.screenshots.length,
    )
  })

  test("keeps to Chrome's limits for screenshots", () => {
    // Each side 320 to 3840 px, the long side at most 2.3 times the short.
    for (const shot of manifest.screenshots) {
      const [width = 0, height = 0] = shot.sizes.split('x').map(Number)
      for (const side of [width, height]) {
        expect(side).toBeGreaterThanOrEqual(320)
        expect(side).toBeLessThanOrEqual(3840)
      }
      expect(
        Math.max(width, height) / Math.min(width, height),
      ).toBeLessThanOrEqual(2.3)
    }
  })
})
