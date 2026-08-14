import { v } from "convex/values";
import { query } from "./_generated/server";
import { DEMO_USER_ID } from "./constants";
import { getOwnedCourse } from "./helpers";

export const list = query({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("courses")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .collect(),
});

export const get = query({
  args: { courseId: v.id("courses") },
  handler: async (ctx, { courseId }) => await getOwnedCourse(ctx, courseId),
});
