import { LogInButton } from "@/components/LogInButton"
import { LogOutButton } from "@/components/LogOutButton"
import { SessionRefresher } from "@/components/SessionRefresher"
import { Timeline } from "@/components/Timeline"
import { api } from "@/convex/_generated/api"
import { fetchAuthAction, fetchAuthQuery } from "@/lib/auth-server"

export default async function Home({ searchParams }: PageProps<"/">) {
  // These read the session cookie, so the page renders on every request
  const [user, timeline, { error }] = await Promise.all([
    fetchAuthQuery(api.users.current),
    fetchAuthAction(api.timeline.get),
    searchParams
  ])

  return (
    <div className="flex min-h-screen items-center justify-center">
      <SessionRefresher />
      <main className="flex w-full max-w-xl flex-col gap-6 px-6 py-16">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">Timeline</h1>
          {user && (
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="truncate font-semibold">{user.name}</span>
              {user.username && (
                <span className="text-zinc-500">@{user.username}</span>
              )}
              <LogOutButton />
            </div>
          )}
        </div>
        {timeline.status === "ok" && <Timeline tweets={timeline.tweets} />}
        {timeline.status === "unavailable" && (
          <p className="text-zinc-500">
            Couldn&apos;t load your timeline from X. Please try again in a few
            minutes.
          </p>
        )}
        {timeline.status === "loginRequired" && (
          <>
            {user && (
              <p className="text-zinc-500">
                Teal can&apos;t access your X account anymore. Log in again to
                see your timeline.
              </p>
            )}
            {!user && error && (
              <p className="text-zinc-500">
                {error === "not_allowed"
                  ? "This X account doesn't have access to Teal."
                  : "Log in didn't finish. Please try again."}
              </p>
            )}
            <LogInButton />
          </>
        )}
      </main>
    </div>
  )
}
