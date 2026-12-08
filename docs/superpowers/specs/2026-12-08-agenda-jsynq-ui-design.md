# Agenda UI rebuilt on the JSYNQ calendar (lean port)

Date: 2026-12-08. Replaces the UI half of `2026-12-01-calendar-design.md`. The server half (routes, JSYNQ clients, models, error codes) stays as merged in PR #2.

## Why

Samuel tested `/agenda` in production and found it weak: poor components, odd visual identity, missing features, bad experience, unusable with 50 colleagues. The JSYNQ calendar (`js_workspace_frontend`, branch `origin/staging`) already solves this. He chose **lean port (A)**: bring the JSYNQ calendar UI into Attende, trimmed to what Attende's API supports.

## Goals

- Look and behave like the JSYNQ calendar: FullCalendar week/day/month grid, toolbar, collapsible left panel, people with colors, colleagues day view, polished event dialog, booking pages as cards with a sectioned editor, and the JSYNQ public booking page.
- Work for a team of 50: searchable people list, pin up to 50, show up to 20 at once, deterministic colors, "free for everyone" slots.
- No server change. Everything goes through the existing actions in `actions/attende/calendar.ts` and the public routes.

## Non-goals (out of scope)

Google sync, cards/CRM overlays on the grid, product tour, calendar sharing and access requests, calendar settings pages, the full JSYNQ `EventModal`, recurrence, reminders, booking form-field builder, avatar upload, event-title templates.

## Anti-goals

- No "JSYNQ" word or brand anywhere a customer or visitor sees.
- No import of the JSYNQ 266 KB `meet.ts` translations, nor of JSYNQ contexts, stores or API hooks. Port components, rewire data.
- Do not lose what PR #2 fixed: stale-load guard, all-day date handling, multi-day edit, the WhatsApp-required public field, Attende error codes, inactive-page states, `/agendar` public and `/agenda` protected.

## Constraints

- Attende stack: Next 14, React 18, Tailwind 3 (same tokens as JSYNQ), radix UI in `components/ui`, date-fns 4, iconsax-react, lucide, yarn 1.
- New deps: `@fullcalendar/core`, `@fullcalendar/react`, `@fullcalendar/daygrid`, `@fullcalendar/timegrid`, `@fullcalendar/interaction` (v6, same major as JSYNQ), `react-day-picker@8.10.1`. Others (framer-motion, vaul, cmdk) only if a ported file truly needs them; prefer existing radix `sheet`/`popover`.
- i18n: Attende format (`lib/i18n/translations/attende/agenda.ts`, en/pt/es, `useAgendaT`). New keys go there.
- Events API range is at most 62 days; a month view fetches the visible grid range (≤ 42 days).
- Tests: scoped jest only (`npx jest <paths> --selectProjects app`). Typecheck `npx tsc --noEmit --pretty false`, then `yarn build` before the PR.

## Approach

Picked by Samuel: **A, lean port**. Alternatives were B (full port including sharing, Google and the full EventModal: weeks of work and server changes) and C (restyle the current custom grid: cheaper but stays "poor" on drag, overlap and density).

## Design

**Data layer.** `useAgendaData({from,to,memberIds})` wraps `loadAgendaEventsAction` with the latest-request guard; `loadAgendaMembersAction` loads members once. An adapter `toCalendarEvents(events, members, colorOf)` maps `AgendaEvent` to FullCalendar `EventInput` (all-day end exclusive, `editable` from the event, busy-only events titled "Busy" and greyed, color by owner). Drag/resize calls `updateAgendaEventAction` and reverts on failure with the Attende error toast.

**Page layout** (ported from `app/calendar/ClientCalendarPage.tsx`, `CalendarPageHeader`, `CalendarToolbar`): header with title and "New event"; toolbar with today, prev/next, range label, view switch (day/week/month), timezone label. Left panel (`CalendarLeftPanel`), collapsible, with tabs:
- **Month**: mini calendar (`src/components/ui/calendar.tsx` port on react-day-picker) to jump dates.
- **People**: search over members, pin (max 50, persisted in localStorage per user), show/hide (max 20 shown), color dot from `colleagueColor(id)`; "Me" always first. Shown people drive `memberIds` of the events load.
- **Booking**: list of booking pages with copy link and open editor.

Mobile (< 768 px): panel becomes a radix `sheet`; grid forced to day view.

**Grid** (port of `CalendarWeekGrid.tsx` + `.css`, `grid/gridContent.tsx`, `grid/MoreEventsList.tsx`): timeGridWeek/timeGridDay/dayGridMonth, now indicator, working-hours shading 08–18, overlap, "+N more" popover, select a range to create, click to open.

**Colleagues day view** (port of `ColleaguesDayView.tsx` + `lib/calendar/commonFreeSlots.ts`): toggle in the toolbar when 2+ people are shown in day view; one column per person, a band marking slots free for everyone.

**Event dialog**: keep Attende's `EventDialog` logic and tests; restyle with JSYNQ patterns: date picker popover (react-day-picker), time select in 15-min steps, all-day switch, `LocationField`, people selector with search (members) plus guest emails as chips. Read-only view for non-editable events.

**Booking pages**: `BookingPagesSection` style cards (title, duration, active switch, copy link, edit, delete). Editor modal with collapsible sections ported from JSYNQ: basics (title, duration, location), `WeeklyAvailabilityEditor`, `ScheduleWindowSection` (buffer, max per day, max advance days), hosts (owner + members), CRM column, active. Maps 1:1 to `BookingPageInput`.

**Public page** `/agendar/[token]`: port `app/book/[token]/components/*` (calendar, slot list, pick step, form step with phone input, confirmation, unavailable state, compact shell), rebranded to the workspace logo/name, keeping Attende loaders, error codes, slot-taken handling and the WhatsApp-required field.

## Left to the builder

Exact file split inside `components/bots-app/agenda/`, CSS details, which JSYNQ sub-features inside a ported file are dropped, test shape.
