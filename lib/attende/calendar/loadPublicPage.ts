import type { PublicBookingPage } from "components/bots-app/public-booking/PublicBookingView"
import { callAttende, unwrapData } from "lib/attende/serverApi"

export type PublicPageLoad = { kind: "ok"; page: PublicBookingPage } | { kind: "not_found" } | { kind: "unavailable" }

/** Only a 404 means "no such page"; a limit, an upstream failure or a throw is a temporary problem the visitor can retry. */
export async function loadPublicPage(token: string, headers: Record<string, string> = {}): Promise<PublicPageLoad> {
  try {
    const response = await callAttende(`/attende/public/booking/${encodeURIComponent(token)}`, { headers })
    if (response.status === 404) return { kind: "not_found" }
    if (!response.ok) return { kind: "unavailable" }
    const page = unwrapData<{ page?: PublicBookingPage }>(await response.json()).page
    return page ? { kind: "ok", page } : { kind: "unavailable" }
  } catch {
    return { kind: "unavailable" }
  }
}
