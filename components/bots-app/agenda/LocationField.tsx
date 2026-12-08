"use client"

import { useId } from "react"
import { locationError, MAX_LINK_CHARS } from "lib/attende/calendar/model"
import type { CalendarLocation } from "lib/attende/calendar/types"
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

const INPUT = "h-10 w-full rounded-lg border border-neutral-100 bg-white px-3 text-body-14 text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"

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
      <label htmlFor={`${id}-kind`} className="mb-1 block text-body-13 font-medium text-neutral-700">
        {t("agendaLocation")}
      </label>
      <select id={`${id}-kind`} value={kind} onChange={(e) => pick(e.target.value as Kind)} className={INPUT}>
        <option value="none">{t("agendaLocationNone")}</option>
        <option value="in_person">{t("agendaLocationInPerson")}</option>
        {(allowVideo || kind === "jsynq_video") && <option value="jsynq_video">{t("agendaLocationVideo")}</option>}
        <option value="link">{t("agendaLocationLink")}</option>
      </select>
      {value?.kind === "in_person" && (
        <div className="mt-2">
          <label htmlFor={`${id}-address`} className="mb-1 block text-body-13 font-medium text-neutral-700">
            {t("agendaLocationAddress")}
          </label>
          <input id={`${id}-address`} value={value.address} maxLength={MAX_LINK_CHARS} onChange={(e) => onChange({ kind: "in_person", address: e.target.value })} className={INPUT} />
        </div>
      )}
      {value?.kind === "link" && (
        <div className="mt-2">
          <label htmlFor={`${id}-url`} className="mb-1 block text-body-13 font-medium text-neutral-700">
            {t("agendaLocationUrl")}
          </label>
          <input id={`${id}-url`} type="url" inputMode="url" placeholder="https://" value={value.url} onChange={(e) => onChange({ kind: "link", url: e.target.value })} className={INPUT} />
        </div>
      )}
      {value?.kind === "jsynq_video" && <p className="mt-1 text-body-13 text-neutral-500">{t("agendaLocationVideoHint")}</p>}
      {errorKey && (
        <p role="alert" className="mt-1 text-body-13 text-error-dark">
          {t(errorKey)}
        </p>
      )}
    </div>
  )
}
