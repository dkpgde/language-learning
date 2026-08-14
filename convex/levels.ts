import { v } from "convex/values";
import { query } from "./_generated/server";
import { DEMO_USER_ID } from "./constants";
import { getCourseProgress, getOwnedCourse, getOwnedLevel } from "./helpers";

export const listByCourse = query({
  args: { courseId: v.id("courses") },
  handler: async (ctx, { courseId }) => {
    await getOwnedCourse(ctx, courseId);
    const [levels, courseProgress, lessonProgress] = await Promise.all([
      ctx.db
        .query("courseLevels")
        .withIndex("by_courseId_order", (q) => q.eq("courseId", courseId))
        .collect(),
      getCourseProgress(ctx, courseId),
      ctx.db
        .query("lessonProgress")
        .withIndex("by_userId_courseId", (q) =>
          q.eq("userId", DEMO_USER_ID).eq("courseId", courseId),
        )
        .collect(),
    ]);

    const completedLessonIds = new Set(
      lessonProgress.filter((item) => item.status === "completed").map((item) => item.lessonId),
    );
    const maxUnlockedOrder = courseProgress?.maxUnlockedLevelOrder ?? 1;

    return await Promise.all(
      levels.map(async (level) => {
        const lessons = await ctx.db
          .query("lessons")
          .withIndex("by_levelId_order", (q) => q.eq("levelId", level._id))
          .collect();
        return {
          ...level,
          isUnlocked: level.order <= maxUnlockedOrder,
          isCurrent: courseProgress?.currentLevelId === level._id,
          isCompleted:
            lessons.length > 0 && lessons.every((lesson) => completedLessonIds.has(lesson._id)),
        };
      }),
    );
  },
});

export const get = query({
  args: { levelId: v.id("courseLevels") },
  handler: async (ctx, { levelId }) => {
    const level = await getOwnedLevel(ctx, levelId);
    const [courseProgress, lessons] = await Promise.all([
      getCourseProgress(ctx, level.courseId),
      ctx.db
        .query("lessons")
        .withIndex("by_levelId_order", (q) => q.eq("levelId", levelId))
        .collect(),
    ]);
    const lessonProgress = await Promise.all(
      lessons.map((lesson) =>
        ctx.db
          .query("lessonProgress")
          .withIndex("by_userId_lessonId", (q) =>
            q.eq("userId", DEMO_USER_ID).eq("lessonId", lesson._id),
          )
          .unique(),
      ),
    );
    return {
      ...level,
      isUnlocked: level.order <= (courseProgress?.maxUnlockedLevelOrder ?? 1),
      isCurrent: courseProgress?.currentLevelId === level._id,
      isCompleted:
        lessons.length > 0 && lessonProgress.every((item) => item?.status === "completed"),
    };
  },
});
