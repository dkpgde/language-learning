import { query } from "./_generated/server";
import { DEMO_USER_ID } from "./constants";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const stats = await ctx.db
      .query("learnerStats")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .unique();
    return (
      stats ?? {
        userId: DEMO_USER_ID,
        xp: 0,
        currentStreak: 0,
        longestStreak: 0,
        updatedAt: 0,
      }
    );
  },
});
