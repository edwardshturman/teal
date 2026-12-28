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
        mapProfileToUser: (profile) => ({ username: profile.data.username }),
        // Pick up changed names and usernames on each log in
        overrideUserInfoOnSignIn: true
      }
    },
    user: {
      additionalFields: { username: { type: "string", required: true } }
    },
    account: {
      encryptOAuthTokens: true,
      // One X account per user
      accountLinking: { enabled: false }
    },
    disabledPaths: [
      // These return X tokens to the browser
      "/get-access-token",
      "/refresh-token",
      // Profiles only ever come from X
      "/update-user"
    ],
    onAPIError: { errorURL: env.SITE_URL },
    plugins: [convex({ authConfig })]
  })
