"use client"

import { ChevronDown } from "lucide-react"
import { useId } from "react"
import { cn } from "@/lib/utils"
import { locationError, MAX_LINK_CHARS } from "lib/attende/calendar/model"
import type { CalendarLocation } from "lib/attende/calendar/types"
import { FIELD_INPUT_CLASS } from "./event/fields"
import type { AgendaT } from "./useAgendaT"

type Kind = "none" | CalendarLocation["kind"]

type Props = {
  value: CalendarLocation | null
  onChange: (next: CalendarLocation | null) => void
  t: AgendaT
  /** A video room can only be chosen when creating an event (or a booking page); hide it when editing one without a room. */
  allowVideo?: boolean
  /** Show the validation message (after a submit attempt). */
  showError?: boolean
  className?: string
}

const INPUT = cn(FIELD_INPUT_CLASS, "h-10")
const LABEL = "mb-2 block text-body-12 font-semibold text-neutral-500"

/** In person / video call / own https link. Shared with the booking pages editor. */
export function LocationField({ value, onChange, t, allowVideo = true, showError = false, className }: Props) {
  const id = useId()
  const kind: Kind = value?.kind ?? "none"
  const errorKey = showError ? locationError(value) : null
  const pick = (next: Kind) => {
    if (next === "none") onChange(null)
    else if (next === "jsynq_video") onChange({ kind: "jsynq_video" })
    else if (next === "in_person") onChange({ kind: "in_person", address: value?.kind === "in_person" ? value.address : "" })
    else onChange({ kind: "link", url: value?.kind === "link" ? value.url : "" })
  }
  return (
    <div className={className}>
      <label htmlFor={`${id}-kind`} className={LABEL}>
        {t("agendaLocation")}
      </label>
      <span className="relative block">
        <select id={`${id}-kind`} value={kind} onChange={(e) => pick(e.target.value as Kind)} className={cn(INPUT, "appearance-none pr-8")}>
          <option value="none">{t("agendaLocationNone")}</option>
          <option value="in_person">{t("agendaLocationInPerson")}</option>
          {(allowVideo || kind === "jsynq_video") && <option value="jsynq_video">{t("agendaLocationVideo")}</option>}
          <option value="link">{t("agendaLocationLink")}</option>
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" aria-hidden />
      </span>
      {value?.kind === "in_person" && (
        <div className="mt-2">
          <label htmlFor={`${id}-address`} className={LABEL}>
            {t("agendaLocationAddress")}
          </label>
          <input id={`${id}-address`} value={value.address} maxLength={MAX_LINK_CHARS} onChange={(e) => onChange({ kind: "in_person", address: e.target.value })} className={INPUT} />
        </div>
      )}
      {value?.kind === "link" && (
        <div className="mt-2">
          <label htmlFor={`${id}-url`} className={LABEL}>
            {t("agendaLocationUrl")}
          </label>
          <input id={`${id}-url`} type="url" inputMode="url" placeholder="https://" value={value.url} onChange={(e) => onChange({ kind: "link", url: e.target.value })} className={INPUT} />
        </div>
      )}
      {value?.kind === "jsynq_video" && <p className="mt-1 text-body-12 text-neutral-500">{t("agendaLocationVideoHint")}</p>}
      {errorKey && (
        <p role="alert" className="mt-1 text-body-12 text-error-dark">
          {t(errorKey)}
        </p>
      )}
    </div>
  )
}
