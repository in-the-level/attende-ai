import { Metadata } from "next"
import { AgendaView } from "components/bots-app/agenda/AgendaView"

export const metadata: Metadata = { title: "Agenda" }

/** The calendar is loaded in the browser: the visible range depends on the user's time zone. `?tab=pages` opens the booking pages. */
export default function AgendaPage({ searchParams }: { searchParams?: { tab?: string } }) {
  return <AgendaView initialTab={searchParams?.tab === "pages" ? "pages" : "calendar"} />
}
