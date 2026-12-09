import { Suspense } from "react"
import { perRequest } from "lib/perRequest"
import { getLinesPillStatusAction } from "lib/bots-app/linesActions"
import { LinesStatusPill, type LinesStatusVariant } from "./LinesStatusPill"
import { LinesStatusPillLive } from "./LinesStatusPillLive"

/** One read per request, however many pills the shell renders (side menu and phone header). */
const loadStatus = perRequest(async () => {
  try {
    return await getLinesPillStatusAction()
  } catch {
    return null
  }
})

async function Loaded({ variant }: { variant: LinesStatusVariant }) {
  return <LinesStatusPillLive variant={variant} initial={await loadStatus()} />
}

/**
 * Channels health, loaded on the server and streamed into the shell: the page never waits for it, and the client
 * does not fetch it again on mount (it only keeps polling). The fallback is the same placeholder the pill shows while loading.
 */
export function LinesStatusPillServer({ variant = "sidebar" }: { variant?: LinesStatusVariant }) {
  return (
    <Suspense fallback={<LinesStatusPill status={{ state: "loading" }} variant={variant} />}>
      <Loaded variant={variant} />
    </Suspense>
  )
}
