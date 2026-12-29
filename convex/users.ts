import { query, type MutationCtx } from "./_generated/server"
import { authComponent } from "./auth"

// Runs when someone logs in for the first time. It's on the account rather than
// the user because only the account has the X user id.
export async function createUserForAccount(
  ctx: MutationCtx,
  account: { accountId: string; userId: string }
): Promise<void> {
  await ctx.db.insert("users", {
    authId: account.userId,
    xUserId: account.accountId
  })
}

type CurrentUser = {
  xUserId: string
  name: string
  username: string | null
}

export const current = query({
  args: {},
  handler: async (ctx): Promise<CurrentUser | null> => {
    const authUser = await authComponent.safeGetAuthUser(ctx)
    if (!authUser) return null

    const user = await ctx.db
      .query("users")
      .withIndex("by_authId", (q) => q.eq("authId", authUser._id))
      .unique()
    if (!user) return null

    return {
      xUserId: user.xUserId,
      name: authUser.name,
      username: authUser.displayUsername ?? null
    }
  }
})
