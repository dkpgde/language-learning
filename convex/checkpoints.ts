import { v } from "convex/values";
import { query } from "./_generated/server";
import { getCourseProgress, getOwnedLevel, publicAssessment } from "./helpers";

export const getForLevel = query({
  args: { levelId: v.id("courseLevels") },
  handler: async (ctx, { levelId }) => {
    await getOwnedLevel(ctx, levelId);
    const assessments = await ctx.db
      .query("assessments")
      .withIndex("by_targetLevelId", (q) => q.eq("targetLevelId", levelId))
      .collect();
    const checkpoint = assessments.find((assessment) => assessment.type === "checkpoint");
    return checkpoint ? publicAssessment(checkpoint) : null;
  },
});

export const canAttempt = query({
  args: { levelId: v.id("courseLevels") },
  handler: async (ctx, { levelId }) => {
    const level = await getOwnedLevel(ctx, levelId);
    const courseProgress = await getCourseProgress(ctx, level.courseId);
    if (level.order <= (courseProgress?.maxUnlockedLevelOrder ?? 1)) {
      return { canAttempt: false, reason: "alreadyUnlocked" as const };
    }

    const assessments = await ctx.db
      .query("assessments")
      .withIndex("by_targetLevelId", (q) => q.eq("targetLevelId", levelId))
      .collect();
    const checkpoint = assessments.find((assessment) => assessment.type === "checkpoint");
    if (!checkpoint) return { canAttempt: false, reason: "checkpointUnavailable" as const };

    return { canAttempt: true, assessmentId: checkpoint._id };
  },
});
