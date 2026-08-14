import type { MutationCtx } from "./_generated/server";
import { DEMO_USER_ID, LESSON_COMPLETION_XP } from "./constants";
import { isoDate, previousIsoDate } from "./helpers";

export async function recordLessonCompletion(ctx: MutationCtx, now: number) {
  const stats = await ctx.db
    .query("learnerStats")
    .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
    .unique();
  const today = isoDate(now);

  if (!stats) {
    await ctx.db.insert("learnerStats", {
      userId: DEMO_USER_ID,
      xp: LESSON_COMPLETION_XP,
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDate: today,
      updatedAt: now,
    });
    return LESSON_COMPLETION_XP;
  }

  let currentStreak = stats.currentStreak;
  if (stats.lastActiveDate !== today) {
    currentStreak = stats.lastActiveDate === previousIsoDate(today) ? currentStreak + 1 : 1;
  }

  await ctx.db.patch(stats._id, {
    xp: stats.xp + LESSON_COMPLETION_XP,
    currentStreak,
    longestStreak: Math.max(stats.longestStreak, currentStreak),
    lastActiveDate: today,
    updatedAt: now,
  });
  return LESSON_COMPLETION_XP;
}
