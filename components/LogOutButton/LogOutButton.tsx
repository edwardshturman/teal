"use client"

import { authClient } from "@/lib/auth-client"

export function LogOutButton() {
  return (
    <button
      type="button"
      // SessionRefresher updates the page afterwards
      onClick={() => authClient.signOut()}
      className="shrink-0 cursor-pointer rounded-md border px-3 py-1.5 text-sm text-zinc-500"
    >
      Log out
    </button>
  )
}
