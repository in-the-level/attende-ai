import { fromViewZone } from "./zone"

export type CalendarLanguage = "en" | "pt" | "es"
export type CalendarTimeFormat = "12h" | "24h"

const INTL_LOCALE: Record<CalendarLanguage, string> = { en: "en-US", pt: "pt-BR", es: "es" }

/** The city part of an IANA zone: "America/Sao_Paulo" → "Sao Paulo", "UTC" → "UTC". */
export function timeZoneCity(zone: string): string {
  return (zone.split("/").pop() || zone).replace(/_/g, " ")
}

/** The zone's offset at `at`, e.g. "GMT-3" / "GMT+5:30" / "GMT". */
export function timeZoneOffset(zone: string, at: Date = new Date()): string {
  try {
    return (
      new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
        .formatToParts(at)
        .find((part) => part.type === "timeZoneName")?.value ?? "GMT"
    )
  } catch {
    return "GMT"
  }
}

/** "Sao Paulo (GMT-3)". */
export function timeZoneShortLabel(zone: string, at: Date = new Date()): string {
  return `${timeZoneCity(zone)} (${timeZoneOffset(zone, at)})`
}

/**
 * The second time zone's clock for a grid slot: `slotWall` is the slot as a wall-clock date of
 * `viewZone` (local getters read that zone's time, as FullCalendar passes it; `null` = the
 * browser's zone), shown in `secondaryZone`. "07:00" / "7:00 AM"; empty for an invalid date or zone.
 */
export function secondaryLabel(
  slotWall: Date,
  viewZone: string | null,
  secondaryZone: string,
  language: CalendarLanguage,
  timeFormat: CalendarTimeFormat
): string {
  if (Number.isNaN(slotWall.getTime())) return ""
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE[language], {
      timeZone: secondaryZone,
      hour: timeFormat === "12h" ? "numeric" : "2-digit",
      minute: "2-digit",
      hour12: timeFormat === "12h",
    }).format(fromViewZone(slotWall, viewZone))
  } catch {
    return ""
  }
}
