import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { DEFAULT_PASSING_SCORE, DEMO_USER_ID } from "./constants";
import { ensureCourseProgress, getOwnedCourse, getOwnedLevel } from "./helpers";

export const start = mutation({
  args: { assessmentId: v.id("assessments") },
  handler: async (ctx, { assessmentId }) => {
    const assessment = await ctx.db.get(assessmentId);
    if (!assessment) throw new Error("Assessment not found");
    if (assessment.courseId) await getOwnedCourse(ctx, assessment.courseId);

    if (assessment.type === "checkpoint") {
      if (!assessment.targetLevelId || assessment.passingScore === undefined) {
        throw new Error("Checkpoint is missing its target level or passing score");
      }
      const targetLevel = await getOwnedLevel(ctx, assessment.targetLevelId);
      const courseProgress = await ensureCourseProgress(ctx, targetLevel.courseId, Date.now());
      if (targetLevel.order <= courseProgress.maxUnlockedLevelOrder) {
        throw new Error("Target level is already unlocked");
      }
    }

    const attempts = await ctx.db
      .query("assessmentAttempts")
      .withIndex("by_userId_assessmentId", (q) =>
        q.eq("userId", DEMO_USER_ID).eq("assessmentId", assessmentId),
      )
      .collect();
    const activeAttempt = attempts.find((attempt) => attempt.status === "inProgress");
    if (activeAttempt) return activeAttempt._id;

    const now = Date.now();
    return await ctx.db.insert("assessmentAttempts", {
      assessmentId,
      userId: DEMO_USER_ID,
      status: "inProgress",
      answers: [],
      startedAt: now,
      updatedAt: now,
    });
  },
});

export const get = query({
  args: { attemptId: v.id("assessmentAttempts") },
  handler: async (ctx, { attemptId }) => {
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== DEMO_USER_ID) throw new Error("Attempt not found");
    return attempt;
  },
});

export const saveAnswer = mutation({
  args: {
    attemptId: v.id("assessmentAttempts"),
    questionId: v.string(),
    answer: v.any(),
  },
  handler: async (ctx, { attemptId, questionId, answer }) => {
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== DEMO_USER_ID) throw new Error("Attempt not found");
    if (attempt.status !== "inProgress") throw new Error("Attempt is already completed");

    const assessment = await ctx.db.get(attempt.assessmentId);
    if (!assessment) throw new Error("Assessment not found");
    const question = assessment.questions.find((item) => item.id === questionId);
    if (!question) throw new Error("Question not found in this assessment");
    if (typeof answer !== "string" || !question.options.some((option) => option.id === answer)) {
      throw new Error("Answer must be one of the question option IDs");
    }

    const answers = attempt.answers.filter((item) => item.questionId !== questionId);
    answers.push({ questionId, answer });
    await ctx.db.patch(attempt._id, { answers, updatedAt: Date.now() });
    return attempt._id;
  },
});

export const submit = mutation({
  args: { attemptId: v.id("assessmentAttempts") },
  handler: async (ctx, { attemptId }) => {
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== DEMO_USER_ID) throw new Error("Attempt not found");
    if (attempt.status === "completed") {
      return { score: attempt.score ?? 0, passed: attempt.passed ?? false };
    }

    const assessment = await ctx.db.get(attempt.assessmentId);
    if (!assessment) throw new Error("Assessment not found");
    const correctCount = assessment.questions.filter((question) => {
      const saved = attempt.answers.find((answer) => answer.questionId === question.id);
      return saved?.answer === question.correctOptionId;
    }).length;
    const score = assessment.questions.length === 0 ? 0 : correctCount / assessment.questions.length;
    const passingScore = assessment.passingScore ?? DEFAULT_PASSING_SCORE;
    const passed = score >= passingScore;
    const now = Date.now();

    await ctx.db.patch(attempt._id, {
      status: "completed",
      score,
      passed,
      completedAt: now,
      updatedAt: now,
    });

    if (assessment.type !== "checkpoint" || !passed) return { score, passed };
    if (!assessment.targetLevelId || assessment.passingScore === undefined) {
      throw new Error("Checkpoint is missing its target level or passing score");
    }

    const targetLevel = await getOwnedLevel(ctx, assessment.targetLevelId);
    if (assessment.courseId && assessment.courseId !== targetLevel.courseId) {
      throw new Error("Checkpoint target belongs to another course");
    }
    const courseProgress = await ensureCourseProgress(ctx, targetLevel.courseId, now);
    if (targetLevel.order <= courseProgress.maxUnlockedLevelOrder) return { score, passed };

    const firstLesson = await ctx.db
      .query("lessons")
      .withIndex("by_levelId_order", (q) => q.eq("levelId", targetLevel._id))
      .first();
    await ctx.db.patch(courseProgress._id, {
      maxUnlockedLevelOrder: Math.max(
        courseProgress.maxUnlockedLevelOrder,
        targetLevel.order,
      ),
      currentLevelId: targetLevel._id,
      currentLessonId: firstLesson?._id,
      updatedAt: now,
    });
    return { score, passed, newlyUnlockedLevelId: targetLevel._id };
  },
});
