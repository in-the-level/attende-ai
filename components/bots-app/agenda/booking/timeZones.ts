import { timeZoneOffset, timeZoneShortLabel } from "lib/attende/calendar/timeZoneLabels"

/** Zones offered in the booking page editor, besides the browser's and the page's own. */
export const COMMON_TIME_ZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Mexico_City",
  "America/Bogota",
  "America/Lima",
  "America/Caracas",
  "America/Santiago",
  "America/Argentina/Buenos_Aires",
  "America/Montevideo",
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Recife",
  "Atlantic/Azores",
  "UTC",
  "Europe/London",
  "Europe/Lisbon",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Rome",
  "Africa/Johannesburg",
  "Europe/Moscow",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const

export const browserZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

export const isZone = (zone: string): boolean => {
  if (!zone) return false
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/** Minutes east of UTC at `at`, read from the "GMT-3" / "GMT+5:30" label. */
function offsetMinutes(zone: string, at: Date): number {
  const match = timeZoneOffset(zone, at).match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/)
  if (!match) return 0
  return (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3] ?? 0))
}

/**
 * The time zone choices: the page's current zone and the browser's, then the common ones, without
 * duplicates, west to east. Each labelled "Sao Paulo (GMT-3)".
 */
export function timeZoneOptions(current: string, at: Date = new Date()): { value: string; label: string }[] {
  const zones = [...new Set([current, browserZone(), ...COMMON_TIME_ZONES].filter(Boolean))]
  return zones
    .map((zone) => ({ zone, valid: isZone(zone) }))
    .sort((a, b) => (a.valid && b.valid ? offsetMinutes(a.zone, at) - offsetMinutes(b.zone, at) || a.zone.localeCompare(b.zone) : a.valid ? 1 : b.valid ? -1 : 0))
    .map(({ zone, valid }) => ({ value: zone, label: valid ? timeZoneShortLabel(zone, at) : zone }))
}
