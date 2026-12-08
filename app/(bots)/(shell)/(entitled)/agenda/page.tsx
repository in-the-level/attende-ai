import { Metadata } from "next"
import { AgendaView } from "components/bots-app/agenda/AgendaView"

export const metadata: Metadata = { title: "Agenda" }

/** The calendar is loaded in the browser: the visible range depends on the user's time zone. */
export default function AgendaPage() {
  return <AgendaView />
}
