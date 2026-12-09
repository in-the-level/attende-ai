import { Suspense } from "react"
import type { InvoicesLoad } from "actions/attende/billing"
import { BillingInvoices, BillingInvoicesLoading } from "./BillingInvoices"

type Props = { workspaceId: string; invoices: Promise<InvoicesLoad | null> }

async function Loaded({ workspaceId, invoices }: Props) {
  const result = await invoices
  return <BillingInvoices workspaceId={workspaceId} initial={result?.success ? (result.data ?? []) : "error"} />
}

/**
 * The invoice list, read on the server in parallel with the plan (Stripe can be slow) and streamed in: the rest of the
 * billing page paints first, and the browser does not ask for it again after load.
 */
export function BillingInvoicesServer(props: Props) {
  return (
    <Suspense fallback={<BillingInvoicesLoading />}>
      <Loaded {...props} />
    </Suspense>
  )
}
