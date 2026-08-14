import { v } from "convex/values";
import { query } from "./_generated/server";
import { getOwnedLesson, getOwnedLevel } from "./helpers";

export const listByLevel = query({
  args: { levelId: v.id("courseLevels") },
  handler: async (ctx, { levelId }) => {
    await getOwnedLevel(ctx, levelId);
    return await ctx.db
      .query("lessons")
      .withIndex("by_levelId_order", (q) => q.eq("levelId", levelId))
      .collect();
  },
});

export const get = query({
  args: { lessonId: v.id("lessons") },
  handler: async (ctx, { lessonId }) => await getOwnedLesson(ctx, lessonId),
});
