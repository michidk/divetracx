/**
 * DiveMate names a signature after the phone's clock when it was signed:
 * `Signature_YYMMDDhhmmss.png`. Returns that wall-clock time, or null.
 */
export function diveMateSignatureTime(path: string): string | null {
  const match = /Signature_(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\.[^/.]+$/.exec(path)
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match
  const value = `20${year}-${month}-${day} ${hour}:${minute}:${second}`
  const parsed = new Date(`${value.replace(' ', 'T')}Z`)
  return Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 19) !== value.replace(' ', 'T')
    ? null
    : value
}

/** The DiveMate file name for a signature signed at a wall-clock time. */
export function diveMateSignaturePath(signedAt: string, extension = 'png'): string {
  const digits = signedAt.replace(/\D/g, '').slice(2, 14)
  return `Signatures/Signature_${digits}.${extension}`
}
