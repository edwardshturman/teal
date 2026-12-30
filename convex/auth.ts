import {
  createClient,
  type AuthFunctions,
  type GenericCtx
} from "@convex-dev/better-auth"
import { convex } from "@convex-dev/better-auth/plugins"
import { betterAuth } from "better-auth/minimal"
import { components, internal } from "./_generated/api"
import type { DataModel } from "./_generated/dataModel"
import { env } from "./_generated/server"
import authConfig from "./auth.config"
import { createUserForAccount } from "./users"

const authFunctions: AuthFunctions = internal.auth

// Adds a row to our `users` table in the same transaction that creates the
// Better Auth account.
export const authComponent = createClient<DataModel>(components.betterAuth, {
  authFunctions,
  triggers: {
    account: { onCreate: createUserForAccount }
  }
})

export const { onCreate, onUpdate, onDelete } = authComponent.triggersApi()

// Checks the X user id rather than the username, because usernames can change
// hands
function isAllowedXUser(profile: Record<string, unknown> | undefined) {
  const { id } = (profile?.data ?? {}) as { id?: string }
  if (!id) return false
  return env.ALLOWED_X_USER_IDS.split(",")
    .map((allowedId) => allowedId.trim())
    .includes(id)
}

export const createAuth = (ctx: GenericCtx<DataModel>) =>
  betterAuth({
    baseURL: env.SITE_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    socialProviders: {
      twitter: {
        clientId: env.X_CLIENT_ID,
        clientSecret: env.X_CLIENT_SECRET,
        // The defaults also ask for `users.email`, which we don't need
        disableDefaultScope: true,
        scope: ["tweet.read", "users.read", "offline.access"],
        // Not `username`: the component requires that to be unique, but X lets
        // someone else take a handle its owner gave up
        mapProfileToUser: (profile) => ({
          displayUsername: profile.data.username
        }),
        // Pick up changed names and usernames on each log in
        overrideUserInfoOnSignIn: true
      }
    },
    user: {
      additionalFields: { displayUsername: { type: "string", required: true } },
      // Runs on every log in, before anything is saved
      validateUserInfo: ({ source }) => {
        if (!isAllowedXUser(source.oauth?.profile)) {
          return { error: "not_allowed" }
        }
      }
    },
    account: {
      encryptOAuthTokens: true,
      // If a first log in fails after saving the user but before the account,
      // the next one has to link the two. They're matched by placeholder email,
      // which is made from the X user id, so it's always the same person.
      accountLinking: {
        trustedProviders: ["twitter"],
        requireLocalEmailVerified: false
      }
    },
    disabledPaths: [
      // These return X tokens to the browser
      "/get-access-token",
      "/refresh-token",
      // This returns the tokens of the person's other sessions
      "/list-sessions",
      // Profiles only ever come from X
      "/update-user"
    ],
    onAPIError: { errorURL: env.SITE_URL },
    plugins: [convex({ authConfig })]
  })
