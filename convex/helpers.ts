import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { DEMO_USER_ID } from "./constants";

type ReadCtx = QueryCtx | MutationCtx;

export async function getOwnedCourse(ctx: ReadCtx, courseId: Id<"courses">) {
  const course = await ctx.db.get(courseId);
  if (!course || course.userId !== DEMO_USER_ID) {
    throw new Error("Course not found");
  }
  return course;
}

export async function getOwnedLevel(ctx: ReadCtx, levelId: Id<"courseLevels">) {
  const level = await ctx.db.get(levelId);
  if (!level) throw new Error("Level not found");
  await getOwnedCourse(ctx, level.courseId);
  return level;
}

export async function getOwnedLesson(ctx: ReadCtx, lessonId: Id<"lessons">) {
  const lesson = await ctx.db.get(lessonId);
  if (!lesson) throw new Error("Lesson not found");
  await getOwnedCourse(ctx, lesson.courseId);
  return lesson;
}

export async function getCourseProgress(ctx: ReadCtx, courseId: Id<"courses">) {
  return await ctx.db
    .query("courseProgress")
    .withIndex("by_userId_courseId", (q) =>
      q.eq("userId", DEMO_USER_ID).eq("courseId", courseId),
    )
    .unique();
}

export async function assertLevelUnlocked(ctx: ReadCtx, levelId: Id<"courseLevels">) {
  const level = await getOwnedLevel(ctx, levelId);
  const progress = await getCourseProgress(ctx, level.courseId);
  const maxUnlockedOrder = progress?.maxUnlockedLevelOrder ?? 1;
  if (level.order > maxUnlockedOrder) throw new Error("Level is locked");
  return level;
}

export async function assertLessonUnlocked(ctx: ReadCtx, lessonId: Id<"lessons">) {
  const lesson = await getOwnedLesson(ctx, lessonId);
  await assertLevelUnlocked(ctx, lesson.levelId);
  return lesson;
}

export async function ensureCourseProgress(
  ctx: MutationCtx,
  courseId: Id<"courses">,
  now: number,
) {
  const existing = await getCourseProgress(ctx, courseId);
  if (existing) return existing;

  const id = await ctx.db.insert("courseProgress", {
    userId: DEMO_USER_ID,
    courseId,
    maxUnlockedLevelOrder: 1,
    updatedAt: now,
  });
  const created = await ctx.db.get(id);
  if (!created) throw new Error("Unable to initialize course progress");
  return created;
}

export async function getLessonProgressRecord(ctx: ReadCtx, lessonId: Id<"lessons">) {
  return await ctx.db
    .query("lessonProgress")
    .withIndex("by_userId_lessonId", (q) =>
      q.eq("userId", DEMO_USER_ID).eq("lessonId", lessonId),
    )
    .unique();
}

export function publicAssessment(assessment: Doc<"assessments">) {
  return {
    ...assessment,
    questions: assessment.questions.map(({ correctOptionId: _, ...question }) => question),
  };
}

export function isoDate(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function previousIsoDate(date: string) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return isoDate(value.getTime());
}
