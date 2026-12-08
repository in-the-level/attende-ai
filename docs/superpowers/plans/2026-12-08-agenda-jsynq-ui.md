# Agenda UI on the JSYNQ calendar: implementation plan

Spec: `docs/superpowers/specs/2026-12-08-agenda-jsynq-ui-design.md` (read it first).
Repo: attende-ai, worktree `/Users/samuelmoreira/Documents/projects/in the level/attende-ai-calendar`, branch `feat/agenda-jsynq-ui`.

## Global Constraints

- **Source of truth for the port:** the JSYNQ frontend at `/Users/samuelmoreira/Documents/projects/in the level/js_workspace_frontend`, branch `origin/staging`. Read files with `git -C "$J" show "origin/staging:<path>"` where `J` is that path. Quote paths: zsh globs `[token]` and `(home)`. Never edit that repo.
- **Port, then rewire.** Copy the JSYNQ markup, Tailwind classes and behaviour; replace JSYNQ data hooks, stores, contexts and `useMeetTranslation` with Attende props, the actions in `actions/attende/calendar.ts`, and `useAgendaT`. Never import `lib/i18n/translations/meet.ts` or any JSYNQ module.
- **No server change.** Do not touch `server/`, `app/api/`, or `actions/attende/calendar.ts` signatures.
- **No "JSYNQ"** string in anything a user or visitor sees.
- **i18n:** every new UI string is a key in `lib/i18n/translations/attende/agenda.ts` with `en`, `pt` and `es` values.
- **Icons:** iconsax-react or lucide-react. **Dates:** date-fns 4. **UI kit:** `components/ui/*` (radix). Add a `components/ui/*` file only when a ported component needs one that is missing.
- **Keep PR #2 behaviour:** latest-request guard on loads, all-day dates without off-by-one (`allDayDate` in `lib/attende/calendar/model.ts`), multi-day edit, Attende error codes → messages (`EVENT_NOT_EDITABLE`, `LOCATION_INVALID`, `SLOT_TAKEN`, `BOOKING_*`, `PAGE_NOT_FOUND`), WhatsApp-required field on the public page, inactive-page state.
- **Range:** the events API refuses ranges over 62 days; month view loads its visible grid (≤ 42 days).
- **Team size:** pin at most 50 people, show at most 20 at once.
- **Tests:** scoped only. App tests: `npx jest <paths> --selectProjects app`. Never run the whole suite. Update or replace the existing tests of any component you rewrite; delete tests only with the component they cover.
- **Typecheck** `npx tsc --noEmit --pretty false` must pass at the end of every task.
- **Package manager:** yarn 1 (`yarn add`). Commit `package.json` and `yarn.lock` together.
- **Commits:** conventional commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push.
- **Env:** the worktree has no `.env.local`; tests and tsc do not need one.

## Task 1: Dependencies, base UI and helpers

- `yarn add @fullcalendar/core@^6 @fullcalendar/react@^6 @fullcalendar/daygrid@^6 @fullcalendar/timegrid@^6 @fullcalendar/interaction@^6 react-day-picker@8.10.1` (match the JSYNQ `package.json` versions on origin/staging where possible).
- Port `src/components/ui/calendar.tsx` to `components/ui/calendar.tsx` (react-day-picker 8, Tailwind classes as in JSYNQ, Attende `cn` helper).
- Port to `lib/attende/calendar/`: `colleagueColors.ts` (from `lib/calendar/colleagueColors.ts`), `commonFreeSlots.ts` (from `lib/calendar/commonFreeSlots.ts`), `timeZoneLabels.ts` (from `lib/calendar/timeZoneLabels.ts`), with their pure logic intact and unit tests for each (deterministic color for the same id; free slots of two people's busy lists; a label for `America/New_York`).
- Add `lib/attende/calendar/peopleStore.ts`: localStorage-backed pinned/shown ids per user key (`attende.agenda.people.<userId>`), with caps 50 pinned and 20 shown enforced, SSR-safe; unit tests.
- No visible UI change yet.

## Task 2: Data hook, adapter and FullCalendar grid

- `components/bots-app/agenda/useAgendaData.ts`: loads events for `{from,to,memberIds}` with the latest-request guard (as in the current `AgendaView.tsx`), exposes `events, loading, failed, reload, replaceEvent`.
- `lib/attende/calendar/toCalendarEvents.ts`: `AgendaEvent[]` → FullCalendar `EventInput[]`: all-day end exclusive and correct (reuse `allDayDate`), `editable` from the event, busy-only events titled with the "Busy" key and muted, `backgroundColor/borderColor` from `colleagueColor(ownerId)`, `extendedProps.event` = original. Unit tests: timed, all-day multi-day, busy-only, not editable.
- `components/bots-app/agenda/CalendarWeekGrid.tsx` + `CalendarWeekGrid.css`: port of JSYNQ `app/calendar/components/CalendarWeekGrid.tsx`, `.css`, `grid/gridContent.tsx`, `grid/MoreEventsList.tsx`. Views `timeGridDay`, `timeGridWeek`, `dayGridMonth`; now indicator; working hours 08:00–18:00 shading; `dayMaxEvents` with "+N more"; `selectable` (select → `onCreate(start,end,allDay)`); `eventClick` → `onOpen(event)`; drag and resize → `onMove(event, start, end, allDay)` which returns a promise; on failure call `info.revert()`. Controlled by `view` and `date` props (use the FullCalendar API ref to `changeView`/`gotoDate`). Locale from `useAgendaT().language`. Drop JSYNQ-only features (cards, Google, kinds filter, sharing).
- Remove the old `CalendarGrid.tsx` and its test once nothing imports it (Task 3 swaps the page; you may keep the old file until then, but the new grid must have its own test rendering a timed and an all-day event).

## Task 3: Page shell, toolbar and left panel (Month and Booking tabs)

- Rewrite `components/bots-app/agenda/AgendaView.tsx` as the port of JSYNQ `app/calendar/ClientCalendarPage.tsx` layout, `CalendarPageHeader.tsx`, `CalendarToolbar.tsx`, `CalendarLeftPanel.tsx`, `panel/MonthTab.tsx`, `panel/BookingTab.tsx`. Keep `PageLayout` from Attende as the outer frame only if it does not fight the full-height calendar; the calendar must fill the viewport height under the app shell.
- Header: title, "New event" button. Toolbar: Today, prev/next, range label (date-fns, locale), view switch day/week/month, timezone label (browser zone via `timeZoneLabels`), button to collapse the left panel.
- Left panel tabs: Month (mini calendar from `components/ui/calendar.tsx`, click jumps the grid), People (placeholder slot filled in Task 4), Booking (list of booking pages from `loadBookingPagesAction` with copy link and an "edit" callback; editor arrives in Task 6 — until then open the existing `BookingPageEditor`).
- Mobile (< 768 px): panel inside `components/ui/sheet.tsx`, grid forced to day view.
- Wire `useAgendaData` + `CalendarWeekGrid`; create/open still use the existing `EventDialog`; move uses `updateAgendaEventAction` with the Attende error toast (`showToast`) and revert.
- The `initialTab="pages"` entry (if any route uses it) must keep working: it opens the Booking tab.
- Update `AgendaView.test.tsx` for the new shell (renders toolbar, switches view, loads events with the range of the view).

## Task 4: People tab

- Port JSYNQ `panel/PeopleTab.tsx` and `panel/AddPeoplePopover.tsx` to the Attende members list (`loadAgendaMembersAction`): "Me" first and always shown; search by name/email; add (pin) up to 50; toggle shown up to 20 with a clear message when the cap is hit; remove; avatar or initials; color dot from `colleagueColor`. State through `peopleStore` (Task 1) keyed by the current user id (find how the Attende app shell exposes the session user; if not available client-side, key by `"me"`).
- Shown people's ids drive the `memberIds` of `useAgendaData`. When only "Me" is shown, pass no filter only if that is what the current API treats as "me"; check `server/modules/calendar/events.ts` to pass the right value.
- Test: pin, cap at 20 shown, search.

## Task 5: Colleagues day view

- Port JSYNQ `app/calendar/components/ColleaguesDayView.tsx` (and what it needs from `lib/calendar/colleaguesDay.ts`, `workingHoursGrid.ts`) into `components/bots-app/agenda/ColleaguesDayView.tsx`: one column per shown person, events positioned by time, a band for slots free for everyone (`commonFreeSlots`), click on a free slot → `onCreate` with those people preselected as members.
- Toolbar toggle "By person" visible in day view when 2+ people are shown.
- Drop JSYNQ working-hours settings: use 08:00–18:00.
- Test: two people, a shared free slot is rendered.

## Task 6: Event dialog restyle

- Keep `EventDialog.tsx` logic, props and validations; restyle following JSYNQ patterns (`app/meet/(home)/components/EventModal/*` for look only): title input big, "when" row with a date popover (`components/ui/calendar.tsx`), start/end time selects in 15-minute steps, all-day switch, multi-day end date, `LocationField`, people selector (searchable members with avatars, chips) and guest emails as chips with validation, description textarea. Read-only layout for `editable:false` / busy-only events. Footer: cancel event (confirm with `alert-dialog`), save.
- Accept an optional `initialMemberIds` prop (used by Task 5).
- Update `EventDialog.test.tsx`; all its current behaviours must still pass.

## Task 7: Booking pages cards and editor

- Port JSYNQ `app/meet/(home)/components/booking/BookingPagesSection.tsx` as `BookingPagesList.tsx` (cards: title, duration, location icon, active switch via `updateBookingPageAction({isActive})`, copy public link, edit, delete with confirm) and `BookingPageModal.tsx` + `BookingPageStep1.tsx`/`Step2.tsx` + `BookingCollapsibleSection.tsx` + `BookingIntegerInput.tsx` + `WeeklyAvailabilityEditor.tsx` + `ScheduleWindowSection.tsx` + `BookingSettingsSection.tsx` as `BookingPageEditor.tsx` (+ sub-files). Only the fields of `BookingPageInput` exist: title, durationMinutes, timezone, availability, bufferMinutes, maxBookingsPerDay, maxAdvance (days), location, ownerId, memberIds, crm, isActive. Drop JSYNQ sections that have no field (reminders, form fields builder, avatar, event title template, calendar choice).
- Keep the current editor's validations and its CRM column picker behaviour; reuse `WeeklyHoursEditor` logic only if the JSYNQ editor misses a case, then delete the old file.
- Used from the Booking tab and wherever the old list was used.
- Update `BookingPageEditor.test.tsx`.

## Task 8: Public booking page

- Port JSYNQ `app/book/[token]/components/*` (BookingCalendar, BookingSlotList, BookingPickStep, BookingFormStep, BookingPhoneInput, BookingConfirmation, BookingUnavailableState, CompactBookingPageShell; and the client flow of `BookingPageClient.tsx`) into `components/bots-app/public-booking/`, replacing `PublicBookingView.tsx` internals.
- Keep the Attende data flow: `app/(bots)/agendar/[token]/page.tsx`, `lib/attende/calendar/loadPublicPage.ts`, the public routes under `app/api/attende/public/booking/**`, the slot range limit, the error codes mapping, slot-taken → refresh slots with a message, the WhatsApp-required phone field, and language from `acceptLanguage`.
- Branding: workspace logo and name from the page payload; no JSYNQ text or logo; a small "Powered by Attende" footer is fine only if the current page already has one.
- Phone input: no new dependency; port JSYNQ's `BookingPhoneInput` only if it does not need `react-phone-number-input`/`libphonenumber-js`; otherwise keep the current phone field styled like JSYNQ.
- Update `PublicBookingView.test.tsx` (pick a day, pick a slot, fill form, confirm; slot taken path; unavailable page).
