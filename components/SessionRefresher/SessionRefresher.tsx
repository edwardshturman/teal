"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { authClient } from "@/lib/auth-client"

// Rerenders the page when someone logs in or out, including in another tab, so
// a timeline doesn't stay on screen after its owner has logged out.
export function SessionRefresher() {
  const router = useRouter()
  const { data, isPending, error } = authClient.useSession()
  const sessionId = data?.session.id ?? null
  const previousId = useRef<string | null>(undefined)

  useEffect(() => {
    if (isPending || error) return
    if (previousId.current !== undefined && previousId.current !== sessionId) {
      router.refresh()
    }
    previousId.current = sessionId
  }, [sessionId, isPending, error, router])

  return null
}
