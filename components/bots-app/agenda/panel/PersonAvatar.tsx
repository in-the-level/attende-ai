"use client"

import { initialsOf, UserAvatar } from "../../account/UserAvatar"

/** 24px avatar of a workspace member: the photo, or initials. Decorative (the name is next to it). */
export function PersonAvatar({ person }: { person: { name: string; email: string; image: string | null } }) {
  return <UserAvatar src={person.image} initials={initialsOf(person.name, person.email)} className="size-6 text-body-10" />
}
