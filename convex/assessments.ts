import { v } from "convex/values";
import { query } from "./_generated/server";
import { getOwnedCourse, publicAssessment } from "./helpers";

export const get = query({
  args: { assessmentId: v.id("assessments") },
  handler: async (ctx, { assessmentId }) => {
    const assessment = await ctx.db.get(assessmentId);
    if (!assessment) throw new Error("Assessment not found");
    if (assessment.courseId) await getOwnedCourse(ctx, assessment.courseId);
    return publicAssessment(assessment);
  },
});

export const listForCourse = query({
  args: { courseId: v.id("courses") },
  handler: async (ctx, { courseId }) => {
    await getOwnedCourse(ctx, courseId);
    const assessments = await ctx.db
      .query("assessments")
      .withIndex("by_courseId", (q) => q.eq("courseId", courseId))
      .collect();
    return assessments.map(publicAssessment);
  },
});
