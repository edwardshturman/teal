"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"

export function LogInButton() {
  const [failed, setFailed] = useState(false)

  async function logIn() {
    setFailed(false)
    const { error } = await authClient.signIn.social({
      provider: "twitter",
      callbackURL: "/",
      errorCallbackURL: "/"
    })
    if (error) setFailed(true)
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={logIn}
        className="cursor-pointer self-start rounded-md border px-3 py-1.5 text-sm"
      >
        Log in with X
      </button>
      {failed && (
        <p role="alert" className="text-sm text-zinc-500">
          Couldn&apos;t start the log in. Please try again.
        </p>
      )}
    </div>
  )
}
