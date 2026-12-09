"use client"

import { DocumentDownload, ExportSquare } from "iconsax-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { getAttendeInvoicesAction } from "actions/attende/billing"
import type { AttendeInvoice } from "lib/attende/billing/model"
import { formatDate, formatMoney } from "lib/attende/format"
import type { BillingTranslationKey } from "lib/i18n/translations/attende/billing"
import { useAcquisitionT } from "../acquisition/useAcquisitionT"
import { actionClass } from "../ui/actionStyles"

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; invoices: AttendeInvoice[] }

const STATUS: Record<string, { key: BillingTranslationKey; tone: string }> = {
  paid: { key: "billInvoiceStatusPaid", tone: "bg-primary-clean text-primary-dark" },
  open: { key: "billInvoiceStatusOpen", tone: "bg-warning-clean text-warning-darkest" },
  void: { key: "billInvoiceStatusVoid", tone: "bg-muted text-neutral-700" },
  uncollectible: { key: "billInvoiceStatusUncollectible", tone: "bg-error-clean text-error-darkest" },
  draft: { key: "billInvoiceStatusDraft", tone: "bg-muted text-neutral-700" },
}

/** Placeholder while the list loads (also the streaming fallback of `BillingInvoicesServer`). */
export function BillingInvoicesLoading() {
  const { t } = useAcquisitionT()
  return (
    <p role="status" className="text-label text-neutral-700">
      {t("billInvoicesLoading")}
    </p>
  )
}

/**
 * Workspace invoices (Stripe, via `GET /attende/billing/invoices` on the Attende backend). `workspaceId` only reloads the
 * list when the workspace changes; the backend reads the workspace from the session. Loading, empty and error are separate states; an error
 * offers a retry and is never shown as "no invoices". Amounts keep the invoice's currency (Stripe minor units).
 */
export function BillingInvoices({ workspaceId, initial }: { workspaceId: string; initial?: AttendeInvoice[] | "error" }) {
  const { t, language } = useAcquisitionT()
  const [state, setState] = useState<State>(() =>
    initial === undefined ? { kind: "loading" } : initial === "error" ? { kind: "error" } : { kind: "ready", invoices: initial }
  )
  // The server's list (`initial`) is for this workspace: load again only when the workspace changes.
  const loadedFor = useRef<string | null>(initial === undefined ? null : workspaceId)

  const load = useCallback(async () => {
    setState({ kind: "loading" })
    try {
      const result = await getAttendeInvoicesAction()
      setState(result.success ? { kind: "ready", invoices: result.data ?? [] } : { kind: "error" })
    } catch {
      setState({ kind: "error" })
    }
  }, [])

  useEffect(() => {
    if (loadedFor.current === workspaceId) return
    loadedFor.current = workspaceId
    void load()
  }, [load, workspaceId])

  if (state.kind === "loading") return <BillingInvoicesLoading />
  if (state.kind === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-control border border-error-lighter bg-error-clean px-4 py-3 text-label text-error-darkest">
        <span className="flex-1">{t("billInvoicesError")}</span>
        <button type="button" className={actionClass({ variant: "secondary", size: "sm" })} onClick={() => void load()}>
          {t("billRetry")}
        </button>
      </div>
    )
  }
  if (state.invoices.length === 0) return <p className="text-label text-neutral-700">{t("billInvoicesEmpty")}</p>

  return (
    <ul className="flex flex-col divide-y divide-border">
      {state.invoices.map((invoice) => {
        const status = invoice.status ? STATUS[invoice.status] : undefined
        const number = invoice.number ?? t("billInvoiceNoNumber")
        return (
          <li key={invoice.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-copy">
            <span className="min-w-28 text-foreground">{formatDate(invoice.created * 1000, language)}</span>
            <span className="min-w-24 font-semibold text-foreground">{formatMoney(invoice.amountPaid / 100, invoice.currency, language) ?? "—"}</span>
            {status && <span className={cn("rounded-full px-2.5 py-0.5 text-caption font-medium", status.tone)}>{t(status.key)}</span>}
            <span className="ml-auto flex items-center gap-1">
              {invoice.hostedInvoiceUrl && (
                <a
                  href={invoice.hostedInvoiceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("billInvoiceView", { number })}
                  title={t("billInvoiceView", { number })}
                  className={actionClass({ variant: "ghost", size: "sm" })}
                >
                  <ExportSquare size={16} aria-hidden />
                </a>
              )}
              {invoice.invoicePdf && (
                <a
                  href={invoice.invoicePdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("billInvoiceDownload", { number })}
                  title={t("billInvoiceDownload", { number })}
                  className={actionClass({ variant: "ghost", size: "sm" })}
                >
                  <DocumentDownload size={16} aria-hidden />
                </a>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
