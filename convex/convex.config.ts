import betterAuth from "@convex-dev/better-auth/convex.config"
import { defineApp } from "convex/server"
import { v } from "convex/values"

const app = defineApp({
  env: {
    // Where the Next.js app is served, e.g. http://localhost:3000
    SITE_URL: v.string(),
    BETTER_AUTH_SECRET: v.string(),
    X_CLIENT_ID: v.string(),
    X_CLIENT_SECRET: v.string(),
    // Who can log in: X user ids, separated by commas
    ALLOWED_X_USER_IDS: v.string()
  }
})

app.use(betterAuth)

export default app
