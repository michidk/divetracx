import { expect, test } from 'bun:test'
import { mediaUrl, publicUrl } from '@/lib/public-url'

test('prefixes root-relative paths and keeps absolute URLs', () => {
  expect(publicUrl('/agency-logos/sdi.svg')).toBe('/agency-logos/sdi.svg')
  expect(publicUrl('https://example.com/logo.png')).toBe('https://example.com/logo.png')
  expect(mediaUrl('dives/a b.webp')).toBe('/media/dives/a%20b.webp')
})
