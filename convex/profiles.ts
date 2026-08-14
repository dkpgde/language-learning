import { mutation, query } from "./_generated/server";
import { DEMO_USER_ID } from "./constants";
import {
  onboardingStatusValidator,
  profileFields,
  profileUpdateFields,
} from "./validators";

export const get = query({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("learnerProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .unique(),
});

export const create = mutation({
  args: {
    ...profileFields,
    onboardingStatus: onboardingStatusValidator,
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("learnerProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .unique();
    if (existing) throw new Error("Learner profile already exists");

    const now = Date.now();
    return await ctx.db.insert("learnerProfiles", {
      userId: DEMO_USER_ID,
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: profileUpdateFields,
  handler: async (ctx, args) => {
    const profile = await ctx.db
      .query("learnerProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .unique();
    if (!profile) throw new Error("Learner profile not found");

    await ctx.db.patch(profile._id, { ...args, updatedAt: Date.now() });
    return profile._id;
  },
});

export const completeOnboarding = mutation({
  args: {},
  handler: async (ctx) => {
    const profile = await ctx.db
      .query("learnerProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .unique();
    if (!profile) throw new Error("Learner profile not found");

    await ctx.db.patch(profile._id, {
      onboardingStatus: "completed",
      updatedAt: Date.now(),
    });
    return profile._id;
  },
});
