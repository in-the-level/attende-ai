import { ReactNode } from "react"
import { BotsShell } from "components/bots-app/BotsShell"
import { LinesStatusPillServer } from "components/bots-app/LinesStatusPillServer"
import { requireBotsSession } from "components/bots-app/server/guards"

/** Every signed-in page: requires a session, renders inside the shell. */
export default async function BotsShellLayout({ children }: { children: ReactNode }) {
  await requireBotsSession()
  return (
    <BotsShell linesSlot={<LinesStatusPillServer />} linesCompactSlot={<LinesStatusPillServer variant="icon" />}>
      {children}
    </BotsShell>
  )
}
