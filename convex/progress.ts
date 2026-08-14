import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { DEMO_USER_ID } from "./constants";
import {
  assertLessonUnlocked,
  ensureCourseProgress,
  getCourseProgress as findCourseProgress,
  getLessonProgressRecord,
  getOwnedCourse,
  getOwnedLesson,
} from "./helpers";
import { recordLessonCompletion } from "./statsHelpers";

export const getCourseProgress = query({
  args: { courseId: v.id("courses") },
  handler: async (ctx, { courseId }) => {
    await getOwnedCourse(ctx, courseId);
    const [courseProgress, levels, lessonProgress] = await Promise.all([
      findCourseProgress(ctx, courseId),
      ctx.db
        .query("courseLevels")
        .withIndex("by_courseId_order", (q) => q.eq("courseId", courseId))
        .collect(),
      ctx.db
        .query("lessonProgress")
        .withIndex("by_userId_courseId", (q) =>
          q.eq("userId", DEMO_USER_ID).eq("courseId", courseId),
        )
        .collect(),
    ]);
    const lessons = (
      await Promise.all(
        levels.map((level) =>
          ctx.db
            .query("lessons")
            .withIndex("by_levelId_order", (q) => q.eq("levelId", level._id))
            .collect(),
        ),
      )
    ).flat();
    const completedLessons = lessonProgress.filter((item) => item.status === "completed").length;
    const totalLessons = lessons.length;

    return {
      ...(courseProgress ?? {
        userId: DEMO_USER_ID,
        courseId,
        maxUnlockedLevelOrder: 1,
        updatedAt: 0,
      }),
      completedLessons,
      totalLessons,
      completionPercentage: totalLessons === 0 ? 0 : completedLessons / totalLessons,
    };
  },
});

export const getLessonProgress = query({
  args: { lessonId: v.id("lessons") },
  handler: async (ctx, { lessonId }) => {
    const lesson = await getOwnedLesson(ctx, lessonId);
    const progress = await getLessonProgressRecord(ctx, lessonId);
    return (
      progress ?? {
        userId: DEMO_USER_ID,
        courseId: lesson.courseId,
        lessonId,
        status: "notStarted" as const,
        progress: 0,
        updatedAt: 0,
      }
    );
  },
});

export const startLesson = mutation({
  args: { lessonId: v.id("lessons") },
  handler: async (ctx, { lessonId }) => {
    const lesson = await assertLessonUnlocked(ctx, lessonId);
    const now = Date.now();
    const existing = await getLessonProgressRecord(ctx, lessonId);
    let progressId;

    if (existing) {
      progressId = existing._id;
      if (existing.status !== "completed") {
        await ctx.db.patch(existing._id, {
          status: "inProgress",
          startedAt: existing.startedAt ?? now,
          updatedAt: now,
        });
      }
    } else {
      progressId = await ctx.db.insert("lessonProgress", {
        userId: DEMO_USER_ID,
        courseId: lesson.courseId,
        lessonId,
        status: "inProgress",
        progress: 0,
        startedAt: now,
        updatedAt: now,
      });
    }

    const courseProgress = await ensureCourseProgress(ctx, lesson.courseId, now);
    await ctx.db.patch(courseProgress._id, {
      currentLevelId: lesson.levelId,
      currentLessonId: lessonId,
      updatedAt: now,
    });
    return progressId;
  },
});

export const updateLessonProgress = mutation({
  args: { lessonId: v.id("lessons"), progress: v.number() },
  handler: async (ctx, { lessonId, progress }) => {
    if (progress < 0 || progress > 1) throw new Error("Progress must be between 0 and 1");
    const lesson = await assertLessonUnlocked(ctx, lessonId);
    const now = Date.now();
    const existing = await getLessonProgressRecord(ctx, lessonId);

    if (existing?.status === "completed") return existing._id;

    const progressId = existing
      ? existing._id
      : await ctx.db.insert("lessonProgress", {
          userId: DEMO_USER_ID,
          courseId: lesson.courseId,
          lessonId,
          status: "inProgress",
          progress,
          startedAt: now,
          updatedAt: now,
        });

    if (existing) {
      await ctx.db.patch(existing._id, {
        status: "inProgress",
        progress,
        startedAt: existing.startedAt ?? now,
        updatedAt: now,
      });
    }

    const courseProgress = await ensureCourseProgress(ctx, lesson.courseId, now);
    await ctx.db.patch(courseProgress._id, {
      currentLevelId: lesson.levelId,
      currentLessonId: lessonId,
      updatedAt: now,
    });
    return progressId;
  },
});

export const completeLesson = mutation({
  args: { lessonId: v.id("lessons") },
  handler: async (ctx, { lessonId }) => {
    const lesson = await assertLessonUnlocked(ctx, lessonId);
    const now = Date.now();
    const existing = await getLessonProgressRecord(ctx, lessonId);

    if (existing?.status === "completed") {
      return { lessonProgressId: existing._id, xpAwarded: 0 };
    }

    const lessonProgressId = existing
      ? existing._id
      : await ctx.db.insert("lessonProgress", {
          userId: DEMO_USER_ID,
          courseId: lesson.courseId,
          lessonId,
          status: "completed",
          progress: 1,
          startedAt: now,
          completedAt: now,
          updatedAt: now,
        });
    if (existing) {
      await ctx.db.patch(existing._id, {
        status: "completed",
        progress: 1,
        startedAt: existing.startedAt ?? now,
        completedAt: now,
        updatedAt: now,
      });
    }

    const [levelLessons, levels, courseProgress] = await Promise.all([
      ctx.db
        .query("lessons")
        .withIndex("by_levelId_order", (q) => q.eq("levelId", lesson.levelId))
        .collect(),
      ctx.db
        .query("courseLevels")
        .withIndex("by_courseId_order", (q) => q.eq("courseId", lesson.courseId))
        .collect(),
      ensureCourseProgress(ctx, lesson.courseId, now),
    ]);
    const progressRecords = await Promise.all(
      levelLessons.map((item) => getLessonProgressRecord(ctx, item._id)),
    );
    const isLevelCompleted = progressRecords.every((item) => item?.status === "completed");
    const nextLevel = levels.find((item) => item.order > (levels.find((l) => l._id === lesson.levelId)?.order ?? 0));
    const newlyUnlockedLevel =
      isLevelCompleted &&
      nextLevel &&
      nextLevel.order > courseProgress.maxUnlockedLevelOrder
        ? nextLevel
        : undefined;

    if (newlyUnlockedLevel) {
      const firstLesson = await ctx.db
        .query("lessons")
        .withIndex("by_levelId_order", (q) => q.eq("levelId", newlyUnlockedLevel._id))
        .first();
      await ctx.db.patch(courseProgress._id, {
        maxUnlockedLevelOrder: newlyUnlockedLevel.order,
        currentLevelId: newlyUnlockedLevel._id,
        currentLessonId: firstLesson?._id,
        updatedAt: now,
      });
    } else if (!isLevelCompleted) {
      const firstIncomplete = levelLessons.find(
        (_, index) => progressRecords[index]?.status !== "completed",
      );
      await ctx.db.patch(courseProgress._id, {
        currentLevelId: lesson.levelId,
        currentLessonId: firstIncomplete?._id,
        updatedAt: now,
      });
    }

    const xpAwarded = await recordLessonCompletion(ctx, now);
    return {
      lessonProgressId,
      xpAwarded,
      ...(newlyUnlockedLevel ? { newlyUnlockedLevelId: newlyUnlockedLevel._id } : {}),
    };
  },
});
