"use client"

import { CheckCircle2, Loader2 } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { getAttendeAgentAction, updateAttendeAgentSetupAction } from "actions/attende/agents"
import { loadBookingPagesAction } from "actions/attende/calendar"
import type { AgentActionError, AgentView } from "lib/attende/agents/types"
import type { AgendaBookingPage } from "lib/attende/calendar/types"
import { ErrorNotice } from "./PlanNotice"
import { useAttendeAgentsT } from "./useAttendeAgentsT"
import { actionClass } from "../ui/actionStyles"

type Props = { agent: AgentView; onSaved: (next: AgentView) => void }

/**
 * "The agent can book": the agent offers the free times of one Attende booking page. Off sends `bookingPageId: null`.
 * Saved on its own (the API takes `calendar` next to the whole form, so the latest saved form is re-read and resent
 * unchanged: other sections are never lost).
 */
export function AgentSchedulingSection({ agent, onSaved }: Props) {
  const { t } = useAttendeAgentsT()
  const savedId = agent.calendar?.bookingPageId ?? null
  const [enabled, setEnabled] = useState(savedId !== null)
  const [pageId, setPageId] = useState(savedId ?? "")
  const [pages, setPages] = useState<AgendaBookingPage[] | null>(null)
  const [pagesFailed, setPagesFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<AgentActionError | null>(null)

  useEffect(() => {
    let live = true
    void loadBookingPagesAction().then((result) => {
      if (!live) return
      if (result.success) setPages(result.data)
      else setPagesFailed(true)
    })
    return () => {
      live = false
    }
  }, [])

  const next = enabled ? pageId || null : null
  const dirty = next !== savedId
  const needsPage = enabled && !pageId
  // Only active pages are offered: JSYNQ ignores an inactive page and books straight on the owner's calendar.
  const activePages = (pages ?? []).filter((page) => page.isActive)
  const savedPage = savedId && pages !== null ? pages.find((page) => page.id === savedId) : undefined
  /** The saved page is switched off or gone: warn, and keep it as an option so the select shows what is saved. */
  const stale: "inactive" | "missing" | null = savedId && pages !== null && !pagesFailed ? (!savedPage ? "missing" : savedPage.isActive ? null : "inactive") : null
  const noPages = pages !== null && activePages.length === 0 && !stale

  const save = async () => {
    if (saving || !dirty || needsPage) return
    setSaving(true)
    setError(null)
    const latest = await getAttendeAgentAction(agent.id)
    if (!latest.success) {
      setSaving(false)
      setError(latest)
      return
    }
    const result = await updateAttendeAgentSetupAction(agent.id, { form: latest.data.form, calendar: { bookingPageId: next } })
    setSaving(false)
    if (!result.success) {
      setError(result)
      return
    }
    setSaved(true)
    onSaved(result.data)
  }

  return (
    <section aria-labelledby="agent-section-scheduling-title" className="rounded-2xl border border-neutral-border bg-white">
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <h2 id="agent-section-scheduling-title" className="text-body-16 font-semibold text-neutral-900">
          {t("schedulingTitle")}
        </h2>
        <label htmlFor="agent-scheduling-toggle" className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-neutral-border bg-white p-3.5">
          <input
            id="agent-scheduling-toggle"
            type="checkbox"
            checked={enabled}
            onChange={(e) => {
              setEnabled(e.target.checked)
              setSaved(false)
              setError(null)
            }}
            className="mt-0.5 size-5 shrink-0 rounded border-neutral-100 accent-[rgb(var(--color-primary,69_173_126))]"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-body-14 font-semibold text-neutral-900">{t("schedulingToggle")}</span>
            <span className="text-body-13 text-neutral-600">{t("schedulingToggleHint")}</span>
          </span>
        </label>

        {enabled && (
          <div className="flex flex-col gap-2">
            {pagesFailed && <p className="text-body-13 text-error-dark">{t("schedulingPagesError")}</p>}
            {noPages ? (
              <div className="flex flex-col items-start gap-2">
                <p className="text-body-14 text-neutral-700">{t("schedulingNoPages")}</p>
                <Link href="/agenda?tab=pages" className={actionClass({ variant: "secondary", size: "md" })}>
                  {t("schedulingCreatePage")}
                </Link>
              </div>
            ) : (
              <>
                <label htmlFor="agent-scheduling-page" className="text-body-14 font-semibold text-neutral-900">
                  {t("schedulingPage")}
                </label>
                <select
                  id="agent-scheduling-page"
                  value={pageId}
                  onChange={(e) => {
                    setPageId(e.target.value)
                    setSaved(false)
                    setError(null)
                  }}
                  className="min-h-11 rounded-xl border border-neutral-border bg-white px-3 text-body-14 text-neutral-900"
                >
                  <option value="">{t("schedulingPagePlaceholder")}</option>
                  {activePages.map((page) => (
                    <option key={page.id} value={page.id}>
                      {page.title}
                    </option>
                  ))}
                  {stale && savedId && (
                    <option value={savedId}>{savedPage ? t("schedulingPageInactive", { title: savedPage.title }) : t("schedulingSavedMissingOption", { id: savedId })}</option>
                  )}
                </select>
                {stale === "inactive" && savedPage && (
                  <p role="alert" className="text-body-13 text-error-dark">
                    {t("schedulingSavedInactive", { title: savedPage.title })}
                  </p>
                )}
                {stale === "missing" && (
                  <p role="alert" className="text-body-13 text-error-dark">
                    {t("schedulingSavedMissing")}
                  </p>
                )}
                {needsPage && pages !== null && <p className="text-body-13 text-neutral-700">{t("schedulingNeedsPage")}</p>}
              </>
            )}
          </div>
        )}

        <ErrorNotice error={error} onRetry={() => void save()} />
        {saved && !dirty && (
          <p role="status" className="flex items-center gap-1.5 text-body-13 font-medium text-success-darkest">
            <CheckCircle2 className="size-4" aria-hidden />
            {t("schedulingSaved")}
          </p>
        )}
        <div className="flex justify-end">
          <button type="button" onClick={() => void save()} disabled={saving || !dirty || needsPage} aria-busy={saving || undefined} className={actionClass({ variant: "primary", size: "lg" })}>
            {saving && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
            {saving ? t("saving") : t("schedulingSave")}
          </button>
        </div>
      </div>
    </section>
  )
}
