import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

export default defineSchema({
  // One row per X account that has logged in. Names, sessions and X tokens live
  // in the Better Auth component's own tables, not here.
  users: defineTable({
    // The user's id in the Better Auth component
    authId: v.string(),
    xUserId: v.string()
  }).index("by_authId", ["authId"])
})
