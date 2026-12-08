import { CalendarRemove } from "iconsax-react"

type Props = {
  title: string
  hint?: string
  logoUrl?: string | null
  pageTitle?: string
}

/** A page that takes no bookings right now (inactive, or temporarily unreachable). No hooks: the server route uses it too. */
export function BookingUnavailableState({ title, hint, logoUrl, pageTitle }: Props) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-4 px-4 py-6 text-center">
      {logoUrl ? (
        <div className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-neutral-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="" className="size-full object-cover" />
        </div>
      ) : (
        <CalendarRemove size={48} className="text-neutral-200" />
      )}
      {pageTitle && <p className="text-body-14 text-neutral-300">{pageTitle}</p>}
      <p className="text-body-18 font-semibold text-neutral-900">{title}</p>
      {hint && <p className="max-w-sm text-body-14 text-neutral-500">{hint}</p>}
    </div>
  )
}
