"use node"

import { ApiError, Client } from "@xdevplatform/xdk"
import { isAPIError } from "better-auth/api"
import { api } from "./_generated/api"
import { action, type ActionCtx } from "./_generated/server"
import { authComponent, createAuth } from "./auth"

type Media = {
  type: string
  src: string
  width: number
  height: number
  alt: string
}

type Tweet = {
  id: string
  text: string
  createdAt: string
  author: { name: string; username: string } | null
  media: Media[]
  likes: number
  retweets: number
  replies: number
}

type TimelineResult =
  | { status: "ok"; tweets: Tweet[] }
  // Logged out, or X no longer accepts this person's tokens
  | { status: "loginRequired" }
  // X is down, rate limiting us, or otherwise not answering
  | { status: "unavailable" }

// Whether X turned down the refresh token itself: revoked, expired or already
// used. Other errors, like X being down or our client secret being wrong, can't
// be fixed by logging in again. X uses status 400 for both, so check the code.
function isRefreshTokenRejected(error: unknown) {
  if (!isAPIError(error)) return false
  const code = (error.cause as { error?: string } | undefined)?.error
  return code === "invalid_request" || code === "invalid_grant"
}

// Returns a working X access token for the logged in user, refreshing it if it
// has expired, or null if they have to log in again. Must never be returned
// from a public function.
async function getXAccessToken(ctx: ActionCtx): Promise<string | null> {
  const { auth, headers } = await authComponent.getAuth(createAuth, ctx)
  const accounts = await auth.api.listUserAccounts({ headers })
  const account = accounts.find((a) => a.providerId === "twitter")
  if (!account) return null

  const getToken = async () => {
    const { accessToken } = await auth.api.getAccessToken({
      body: { accountId: account.id },
      headers
    })
    return accessToken || null
  }

  try {
    return await getToken()
  } catch (error) {
    if (!isRefreshTokenRejected(error)) throw error
  }

  // X refresh tokens work once, so another tab may have just used this one.
  // Give it a moment to save the new tokens, then look again.
  await new Promise((resolve) => setTimeout(resolve, 1000))

  try {
    return await getToken()
  } catch (error) {
    if (!isRefreshTokenRejected(error)) throw error
    return null
  }
}

async function fetchTweets(
  accessToken: string,
  xUserId: string
): Promise<Tweet[]> {
  const client = new Client({ accessToken })

  const timeline = await client.users.getTimeline(xUserId, {
    maxResults: 10,
    tweetFields: [
      "created_at",
      "author_id",
      "text",
      "public_metrics",
      "entities"
    ],
    expansions: ["author_id", "attachments.media_keys"],
    userFields: ["name", "username"],
    mediaFields: [
      "type",
      "url",
      "preview_image_url",
      "width",
      "height",
      "alt_text"
    ],
    exclude: ["retweets"]
  })

  if (!timeline.data) {
    // Nothing to show isn't an error
    if (timeline.meta?.resultCount === 0) return []
    throw new Error("Failed to fetch timeline")
  }

  const users = timeline.includes?.users ?? []
  const authorsById = new Map(
    users.map((u) => [u.id, { name: u.name, username: u.username }])
  )

  // The SDK's Media type omits url/previewImageUrl/altText, but the API
  // returns them when requested — read via a loose shape.
  const media = (timeline.includes?.media ?? []) as unknown as Array<
    Record<string, unknown>
  >
  const mediaByKey = new Map(media.map((m) => [m.mediaKey as string, m]))

  return timeline.data.map((tweet) => {
    const t = tweet as Record<string, unknown>
    const metrics = t.publicMetrics as Record<string, number> | undefined
    const attachments = t.attachments as { mediaKeys?: string[] } | undefined
    const entities = t.entities as
      | { urls?: Array<{ url: string; mediaKey?: string }> }
      | undefined

    // Strip the trailing t.co links that just point to attached media
    // (identified by a mediaKey); leave real external links intact.
    let text = t.text as string
    for (const u of entities?.urls ?? []) {
      if (u.mediaKey) text = text.replace(u.url, "")
    }
    text = text.trim()

    const tweetMedia = (attachments?.mediaKeys ?? [])
      .map((key) => mediaByKey.get(key))
      .filter((m): m is Record<string, unknown> => m != null)
      .map((m) => {
        const type = m.type as string
        // Photos expose `url`; videos/GIFs only a static `previewImageUrl`.
        const src = (m.url ?? m.previewImageUrl) as string | undefined
        if (!src) return null
        return {
          type,
          src,
          width: (m.width as number) ?? 0,
          height: (m.height as number) ?? 0,
          alt: (m.altText as string) ?? ""
        }
      })
      .filter((m): m is NonNullable<typeof m> => m != null)

    return {
      id: t.id as string,
      text,
      createdAt: t.createdAt as string,
      author: authorsById.get(t.authorId as string) ?? null,
      media: tweetMedia,
      likes: metrics?.likeCount ?? 0,
      retweets: metrics?.retweetCount ?? 0,
      replies: metrics?.replyCount ?? 0
    }
  })
}

export const get = action({
  args: {},
  handler: async (ctx): Promise<TimelineResult> => {
    const user = await ctx.runQuery(api.users.current)
    if (!user) return { status: "loginRequired" }

    try {
      const accessToken = await getXAccessToken(ctx)
      if (!accessToken) return { status: "loginRequired" }

      return {
        status: "ok",
        tweets: await fetchTweets(accessToken, user.xUserId)
      }
    } catch (error) {
      // The person revoked access before the token expired
      if (error instanceof ApiError && error.status === 401) {
        return { status: "loginRequired" }
      }
      console.error("Failed to load timeline", error)
      return { status: "unavailable" }
    }
  }
})
