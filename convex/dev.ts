import type { Infer } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { DEMO_COURSE_TITLE, DEMO_USER_ID } from "./constants";
import { generatedCourseSeed } from "./seedCourse";
import { assessmentQuestionValidator, contentBlockValidator } from "./validators";

type ContentBlock = Infer<typeof contentBlockValidator>;
type AssessmentQuestion = Infer<typeof assessmentQuestionValidator>;
type SeedLevel = (typeof generatedCourseSeed.levels)[number];
type SeedLesson = SeedLevel["lessons"][number];
type SeedBlock = SeedLesson["contentBlocks"][number];

const demoOnboardingAnswers = {
  whatDoYouWantToLearn: "German",
  purpose: "I need German to get a job.",
  personalEvent: "I am at an integration office in Germany.",
  businessDreams: "I want to work as a mechanic.",
  learnerType: "Young professional",
  timeline: "6 months",
  commitment: "Every day",
  learningStyle: ["Practical exercises", "Multiple choice", "Audio"],
  currentLevel: "I know a little German.",
  aspirationalPersona: "A good mechanic who can work independently in Germany.",
};

function demoProfileData(now: number) {
  return {
    userId: DEMO_USER_ID,
    targetLanguage: demoOnboardingAnswers.whatDoYouWantToLearn,
    nativeLanguage: "English",
    selfReportedLevel: demoOnboardingAnswers.currentLevel,
    learnerType: demoOnboardingAnswers.learnerType,
    goals: ["Get a job in Germany", "Work independently as a mechanic"],
    purpose: demoOnboardingAnswers.purpose,
    personalContext: demoOnboardingAnswers.personalEvent,
    professionalContext: demoOnboardingAnswers.businessDreams,
    timeline: { intendedDurationWeeks: 26 },
    commitment: { frequency: "daily" as const, sessionsPerWeek: 7 },
    learningPreferences: {
      preferredFormats: demoOnboardingAnswers.learningStyle,
      audioPreference: true,
    },
    aspirationalPersona: demoOnboardingAnswers.aspirationalPersona,
    onboardingStatus: "completed" as const,
    updatedAt: now,
  };
}

function normalizeContentBlocks(
  levelOrder: number,
  lessonOrder: number,
  blocks: readonly SeedBlock[],
): ContentBlock[] {
  return blocks.map((block, index) => {
    const id = `level-${levelOrder}-lesson-${lessonOrder}-block-${index + 1}`;

    switch (block.type) {
      case "theory":
        return { id, type: "theory", title: block.title, markdown: block.content };
      case "vocabulary":
        return {
          id,
          type: "vocabulary",
          items: block.items.map((item) => ({ ...item })),
        };
      case "dialogue":
        return {
          id,
          type: "dialogue",
          lines: block.lines.map((line) => ({ ...line })),
        };
      case "multipleChoice":
        return {
          id,
          type: "multipleChoice",
          prompt: block.question,
          options: block.options.map((option) => ({ ...option })),
          correctOptionId: block.correctOptionId,
          explanation: block.explanation,
        };
      case "practice":
        return {
          id,
          type: "practice",
          prompt: block.instruction,
          sampleAnswer: block.expectedAnswer,
        };
    }
  });
}

function milestoneQuestions(level: SeedLevel): AssessmentQuestion[] {
  const questions: AssessmentQuestion[] = [];
  for (const lesson of level.lessons) {
    for (const [blockIndex, block] of lesson.contentBlocks.entries()) {
      if (block.type !== "multipleChoice") continue;
      questions.push({
        id: `milestone-${level.order}-${lesson.order}-${blockIndex + 1}`,
        type: "multipleChoice",
        prompt: block.question,
        options: block.options.map((option) => ({ ...option })),
        correctOptionId: block.correctOptionId,
      });
    }
  }
  return questions;
}

async function ensureDemoUser(ctx: MutationCtx, now: number) {
  let profile = await ctx.db
    .query("learnerProfiles")
    .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
    .unique();
  if (!profile) {
    const profileId = await ctx.db.insert("learnerProfiles", {
      ...demoProfileData(now),
      createdAt: now,
    });
    profile = await ctx.db.get(profileId);
  } else {
    await ctx.db.patch(profile._id, demoProfileData(now));
    profile = await ctx.db.get(profile._id);
  }

  let stats = await ctx.db
    .query("learnerStats")
    .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
    .unique();
  if (!stats) {
    const statsId = await ctx.db.insert("learnerStats", {
      userId: DEMO_USER_ID,
      xp: 120,
      currentStreak: 4,
      longestStreak: 7,
      lastActiveDate: new Date(now).toISOString().slice(0, 10),
      updatedAt: now,
    });
    stats = await ctx.db.get(statsId);
  }

  return { profileId: profile!._id, statsId: stats!._id };
}

export const seedDemoUser = internalMutation({
  args: {},
  handler: async (ctx) => await ensureDemoUser(ctx, Date.now()),
});

export const seedDemoCourse = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const user = await ensureDemoUser(ctx, now);
    const existing = (
      await ctx.db
        .query("courses")
        .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
        .collect()
    ).find((course) => course.title === DEMO_COURSE_TITLE);

    if (existing) {
      await ctx.db.patch(existing._id, {
        profileSnapshot: demoOnboardingAnswers,
        updatedAt: now,
      });
      return { ...user, courseId: existing._id, created: false };
    }

    const courseSeed = generatedCourseSeed.course;
    const courseId = await ctx.db.insert("courses", {
      userId: DEMO_USER_ID,
      title: courseSeed.title,
      description: courseSeed.description,
      targetLanguage: courseSeed.targetLanguage,
      startingLevel: courseSeed.startingLevel,
      targetLevel: "B1",
      targetOutcome: courseSeed.targetOutcome,
      status: "ready",
      profileSnapshot: demoOnboardingAnswers,
      createdAt: now,
      updatedAt: now,
    });

    const levelIds: Array<Id<"courseLevels">> = [];
    const lessonIdsByLevel: Array<Array<Id<"lessons">>> = [];

    for (const levelSeed of generatedCourseSeed.levels) {
      const levelId = await ctx.db.insert("courseLevels", {
        courseId,
        order: levelSeed.order,
        title: levelSeed.title,
        description: levelSeed.goal,
        levelLabel: levelSeed.levelLabel,
        milestone: {
          title: `${levelSeed.title} milestone`,
          description: levelSeed.goal,
        },
        createdAt: now,
        updatedAt: now,
      });
      levelIds.push(levelId);

      const lessonIds: Array<Id<"lessons">> = [];
      for (const lessonSeed of levelSeed.lessons) {
        lessonIds.push(
          await ctx.db.insert("lessons", {
            courseId,
            levelId,
            order: lessonSeed.order,
            title: lessonSeed.title,
            objective: lessonSeed.objective,
            contentBlocks: normalizeContentBlocks(
              levelSeed.order,
              lessonSeed.order,
              lessonSeed.contentBlocks,
            ),
            createdAt: now,
            updatedAt: now,
          }),
        );
      }
      lessonIdsByLevel.push(lessonIds);

      const questions = milestoneQuestions(levelSeed);
      await ctx.db.insert("assessments", {
        courseId,
        levelId,
        type: "milestone",
        title: `${levelSeed.title} milestone`,
        description: `Review the core material from Level ${levelSeed.order}.`,
        passingScore: 0.8,
        questions,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const levelSeed of generatedCourseSeed.levels) {
      const checkpoint = levelSeed.checkpoint;
      if (!checkpoint) continue;

      const targetIndex = generatedCourseSeed.levels.findIndex(
        (level) => level.order === checkpoint.targetLevelOrder,
      );
      const targetLevelId = levelIds[targetIndex];
      if (!targetLevelId) throw new Error("Checkpoint target level not found");

      await ctx.db.insert("assessments", {
        courseId,
        type: "checkpoint",
        title: `Jump to Level ${checkpoint.targetLevelOrder}`,
        description: `Pass this checkpoint to unlock ${levelSeed.title}.`,
        targetLevelId,
        passingScore: checkpoint.passingScore,
        questions: checkpoint.questions.map((question) => ({
          ...question,
          options: question.options.map((option) => ({ ...option })),
        })),
        createdAt: now,
        updatedAt: now,
      });
    }

    await ctx.db.insert("courseProgress", {
      userId: DEMO_USER_ID,
      courseId,
      maxUnlockedLevelOrder: 2,
      currentLevelId: levelIds[1],
      currentLessonId: lessonIdsByLevel[1][0],
      updatedAt: now,
    });

    for (const [index, lessonId] of lessonIdsByLevel[0].entries()) {
      const completedAt = now - (lessonIdsByLevel[0].length - index) * 86_400_000;
      await ctx.db.insert("lessonProgress", {
        userId: DEMO_USER_ID,
        courseId,
        lessonId,
        status: "completed",
        progress: 1,
        startedAt: completedAt - 15 * 60_000,
        completedAt,
        updatedAt: completedAt,
      });
    }
    await ctx.db.insert("lessonProgress", {
      userId: DEMO_USER_ID,
      courseId,
      lessonId: lessonIdsByLevel[1][0],
      status: "inProgress",
      progress: 0.4,
      startedAt: now - 5 * 60_000,
      updatedAt: now,
    });

    return {
      ...user,
      courseId,
      created: true,
      levelCount: levelIds.length,
      lessonCount: lessonIdsByLevel.flat().length,
    };
  },
});

export const resetDemoData = internalMutation({
  args: {},
  handler: async (ctx) => {
    let deleted = 0;
    const attempts = await ctx.db
      .query("assessmentAttempts")
      .withIndex("by_userId_assessmentId", (q) => q.eq("userId", DEMO_USER_ID))
      .collect();
    for (const attempt of attempts) {
      await ctx.db.delete(attempt._id);
      deleted += 1;
    }

    const courses = await ctx.db
      .query("courses")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .collect();
    for (const course of courses) {
      const [lessonProgress, courseProgress, assessments, levels] = await Promise.all([
        ctx.db
          .query("lessonProgress")
          .withIndex("by_userId_courseId", (q) =>
            q.eq("userId", DEMO_USER_ID).eq("courseId", course._id),
          )
          .collect(),
        ctx.db
          .query("courseProgress")
          .withIndex("by_userId_courseId", (q) =>
            q.eq("userId", DEMO_USER_ID).eq("courseId", course._id),
          )
          .collect(),
        ctx.db
          .query("assessments")
          .withIndex("by_courseId", (q) => q.eq("courseId", course._id))
          .collect(),
        ctx.db
          .query("courseLevels")
          .withIndex("by_courseId_order", (q) => q.eq("courseId", course._id))
          .collect(),
      ]);

      for (const record of [...lessonProgress, ...courseProgress, ...assessments]) {
        await ctx.db.delete(record._id);
        deleted += 1;
      }
      for (const level of levels) {
        const lessons = await ctx.db
          .query("lessons")
          .withIndex("by_levelId_order", (q) => q.eq("levelId", level._id))
          .collect();
        for (const lesson of lessons) {
          await ctx.db.delete(lesson._id);
          deleted += 1;
        }
        await ctx.db.delete(level._id);
        deleted += 1;
      }
      await ctx.db.delete(course._id);
      deleted += 1;
    }

    const profile = await ctx.db
      .query("learnerProfiles")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .unique();
    const stats = await ctx.db
      .query("learnerStats")
      .withIndex("by_userId", (q) => q.eq("userId", DEMO_USER_ID))
      .unique();
    if (profile) {
      await ctx.db.delete(profile._id);
      deleted += 1;
    }
    if (stats) {
      await ctx.db.delete(stats._id);
      deleted += 1;
    }

    return { deleted };
  },
});

