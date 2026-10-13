export function freshness(iso: string | null): string {
  if (!iso) return 'No upload recorded'
  const elapsed = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000))
  if (elapsed < 1) return 'Less than a minute ago'
  if (elapsed < 60) return `${elapsed} minute${elapsed === 1 ? '' : 's'} ago`
  const hours = Math.floor(elapsed / 60)
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}
