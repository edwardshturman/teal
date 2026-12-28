"use client"

import { useRouter } from "next/navigation"
import { authClient } from "@/lib/auth-client"

export function LogOutButton() {
  const router = useRouter()

  async function logOut() {
    await authClient.signOut()
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={logOut}
      className="shrink-0 cursor-pointer rounded-md border px-3 py-1.5 text-sm text-zinc-500"
    >
      Log out
    </button>
  )
}
