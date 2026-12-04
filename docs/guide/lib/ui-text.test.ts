import { describe, expect, test } from 'vitest'
import en from '../../../messages/en.json' with { type: 'json' }
import fi from '../../../messages/fi.json' with { type: 'json' }
import sv from '../../../messages/sv.json' with { type: 'json' }
import { uiText } from './ui-text.ts'

describe('UI names in the guide come from the messages', () => {
  test('A button name in Finnish', () => {
    expect(uiText(fi, 'account_title')).toBe('Tili')
  })

  test('A button name in Swedish and English', () => {
    expect(uiText(sv, 'account_title')).toBe('Konto')
    expect(uiText(en, 'account_title')).toBe('Account')
  })

  test('An unknown key', () => {
    expect(() => uiText(fi, 'account_titel')).toThrow('"account_titel"')
  })

  test('A message with a variable', () => {
    expect(() => uiText(fi, 'year_summary_empty_title')).toThrow(
      /"year_summary_empty_title".*\{year\}/,
    )
  })

  test('A message with plural forms', () => {
    expect(() => uiText(fi, 'amounts_effect_acquisition_down')).toThrow(
      'plural',
    )
  })
})
