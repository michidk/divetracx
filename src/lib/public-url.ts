/**
 * Prefixes a root-relative path with the build's base path (`/` unless hosted
 * below a subpath). Absolute URLs pass through unchanged.
 */
export function publicUrl(path: string) {
  if (/^[a-z]+:/i.test(path)) return path
  return `${import.meta.env.BASE_URL ?? '/'}${path.replace(/^\//, '')}`
}

export function mediaUrl(storagePath: string) {
  return publicUrl(`media/${storagePath.split('/').map(encodeURIComponent).join('/')}`)
}
