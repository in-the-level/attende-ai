import { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { PublicBookingView } from "components/bots-app/public-booking/PublicBookingView"
import { languageFromAcceptLanguage } from "lib/attende/calendar/acceptLanguage"
import { loadPublicPage } from "lib/attende/calendar/loadPublicPage"
import { publicBookingEntries } from "lib/i18n/translations/attende/publicBooking"
import { translateShellEntry } from "lib/i18n/translations/attende/shellTranslator"

export const dynamic = "force-dynamic"

type Props = { params: { token: string } }

const languageOf = () => languageFromAcceptLanguage(headers().get("accept-language"))
const text = (key: "pbTitle" | "pbErrUnavailable") => translateShellEntry(publicBookingEntries, languageOf(), key)

export function generateMetadata(): Metadata {
  return { title: text("pbTitle") }
}

/**
 * Public, anonymous. Only tokens the Attende registered resolve; an unknown token is a 404, any other failure a retryable
 * message. Read in process (no session), forwarding the visitor's address so the per-IP read limit is theirs.
 */
export default async function PublicBookingPageRoute({ params }: Props) {
  const incoming = headers()
  const forwarded: Record<string, string> = {}
  const ip = incoming.get("x-forwarded-for") ?? incoming.get("x-real-ip")
  if (ip) forwarded["x-forwarded-for"] = ip

  const loaded = await loadPublicPage(params.token, forwarded)
  if (loaded.kind === "not_found") notFound()
  if (loaded.kind === "unavailable") {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-4 text-center">
        <p className="text-body-14 text-neutral-700">{text("pbErrUnavailable")}</p>
      </main>
    )
  }
  return <PublicBookingView token={params.token} page={loaded.page} language={languageOf()} />
}
