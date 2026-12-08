import { Building } from "iconsax-react"
import { cn } from "@/lib/utils"
import type { PublicBookingPage, PublicT } from "./publicBookingApi"

/** Where the meeting happens: an address, a generic video label, or the link itself. */
export function LocationText({ location, t }: { location: PublicBookingPage["location"]; t: PublicT }) {
  if (location.kind === "in_person") return <span>{location.address}</span>
  if (location.kind === "jsynq_video") return <span>{t("pbLocationVideo")}</span>
  if (location.kind === "link") {
    return (
      <a href={location.url} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-primary-dark underline">
        {location.url}
      </a>
    )
  }
  return null
}

/** The workspace logo (or a neutral placeholder), JSYNQ's round avatar slot. */
export function CompanyAvatar({ logoUrl, size }: { logoUrl: string | null; size: "md" | "lg" }) {
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-10", size === "lg" ? "size-[72px] sm:size-[88px]" : "size-14 sm:size-16")}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="size-full object-cover" />
      ) : (
        <Building size={size === "lg" ? 32 : 26} className="text-neutral-200" />
      )}
    </div>
  )
}

/** Logo, workspace name, page title, duration and place: the top of the pick step. */
export function BookingPageHeader({ page, t }: { page: PublicBookingPage; t: PublicT }) {
  return (
    <div className="flex items-center gap-4">
      <CompanyAvatar logoUrl={page.company.logoUrl} size="md" />
      <div className="min-w-0">
        <p className="truncate text-body-14 font-semibold text-neutral-500">{page.company.name}</p>
        <h1 className="text-body-18 font-semibold text-neutral-900">{page.title}</h1>
        <p className="flex flex-wrap items-center gap-x-2 text-body-14 text-neutral-500">
          <span>{t("pbDuration", { minutes: page.durationMinutes })}</span>
          <span aria-hidden="true">·</span>
          <LocationText location={page.location} t={t} />
        </p>
      </div>
    </div>
  )
}
