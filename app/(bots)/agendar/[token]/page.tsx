import { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { PublicBookingView, type PublicBookingPage } from "components/bots-app/public-booking/PublicBookingView"
import { languageFromAcceptLanguage } from "lib/attende/calendar/acceptLanguage"
import { callAttende, unwrapData } from "lib/attende/serverApi"

export const metadata: Metadata = { title: "Agendar" }
export const dynamic = "force-dynamic"

type Props = { params: { token: string } }

/**
 * Public, anonymous. Only tokens the Attende registered resolve; anything else is a 404. Read in process (no session),
 * forwarding the visitor's address so the per-IP read limit is theirs and not one shared by every visitor.
 */
export default async function PublicBookingPageRoute({ params }: Props) {
  const incoming = headers()
  const forwarded: Record<string, string> = {}
  const ip = incoming.get("x-forwarded-for") ?? incoming.get("x-real-ip")
  if (ip) forwarded["x-forwarded-for"] = ip

  let page: PublicBookingPage | null = null
  try {
    const response = await callAttende(`/attende/public/booking/${encodeURIComponent(params.token)}`, { headers: forwarded })
    if (response.ok) page = (unwrapData<{ page: PublicBookingPage }>(await response.json())).page
  } catch {
    page = null
  }
  if (!page) notFound()

  return <PublicBookingView token={params.token} page={page} language={languageFromAcceptLanguage(incoming.get("accept-language"))} />
}
