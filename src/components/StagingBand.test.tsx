import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { overwriteGetLocale } from '#/paraglide/runtime.js'
import { StagingBand } from './StagingBand'

const build = 'PR #297 · b2f669b'

describe('The staging band names the build', () => {
  afterEach(() => {
    overwriteGetLocale(() => 'en')
  })

  test('The band names the build', () => {
    overwriteGetLocale(() => 'fi')
    render(<StagingBand deployment={{ environment: 'staging', build }} />)
    expect(
      screen.getByText('Testiympäristö · PR #297 · b2f669b'),
    ).toBeInTheDocument()
  })

  test.each([
    ['sv', 'Testmiljö'],
    ['en', 'Test environment'],
  ] as const)('in %s it says %s', (locale, word) => {
    overwriteGetLocale(() => locale)
    render(<StagingBand deployment={{ environment: 'staging', build }} />)
    expect(screen.getByText(`${word} · ${build}`)).toBeInTheDocument()
  })

  test('No band in production', () => {
    const { container } = render(
      <StagingBand deployment={{ environment: 'production', build }} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  test('no band locally or without the data', () => {
    const { container } = render(
      <>
        <StagingBand deployment={{ environment: 'local', build: '' }} />
        <StagingBand deployment={undefined} />
      </>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
