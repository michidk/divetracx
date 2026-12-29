import { describe, expect, test } from 'bun:test'
import { diveMateSignaturePath, diveMateSignatureTime } from './signature'

describe('DiveMate signature file names', () => {
  test('reads the signing time from the file name', () => {
    expect(
      diveMateSignatureTime(
        '/storage/emulated/0/DiveMate/Signatures/Signature_260726151343.png',
      ),
    ).toBe('2026-07-26 15:13:43')
  })

  test('ignores names without a valid time', () => {
    expect(diveMateSignatureTime('Signatures/scan.png')).toBeNull()
    expect(diveMateSignatureTime('Signatures/Signature_261332151343.png')).toBeNull()
  })

  test('round-trips through the DiveMate path', () => {
    expect(diveMateSignaturePath('2026-07-26 15:13:43')).toBe(
      'Signatures/Signature_260726151343.png',
    )
    expect(diveMateSignatureTime(diveMateSignaturePath('2026-07-26 15:13:43'))).toBe(
      '2026-07-26 15:13:43',
    )
  })
})
