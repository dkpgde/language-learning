import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  answerValidator,
  assessmentQuestionValidator,
  commitmentValidator,
  contentBlockValidator,
  learningPreferencesValidator,
  onboardingStatusValidator,
  timelineValidator,
} from "./validators";

export default defineSchema({
  learnerProfiles: defineTable({
    userId: v.string(),
    targetLanguage: v.string(),
    nativeLanguage: v.optional(v.string()),
    selfReportedLevel: v.optional(v.string()),
    learnerType: v.optional(v.string()),
    goals: v.optional(v.array(v.string())),
    purpose: v.optional(v.string()),
    personalContext: v.optional(v.string()),
    professionalContext: v.optional(v.string()),
    timeline: v.optional(timelineValidator),
    commitment: v.optional(commitmentValidator),
    learningPreferences: v.optional(learningPreferencesValidator),
    aspirationalPersona: v.optional(v.string()),
    onboardingStatus: onboardingStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  courses: defineTable({
    userId: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    targetLanguage: v.string(),
    startingLevel: v.optional(v.string()),
    targetLevel: v.optional(v.string()),
    targetOutcome: v.optional(v.string()),
    status: v.union(v.literal("draft"), v.literal("ready"), v.literal("archived")),
    profileSnapshot: v.optional(v.any()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  courseLevels: defineTable({
    courseId: v.id("courses"),
    order: v.number(),
    title: v.string(),
    description: v.optional(v.string()),
    levelLabel: v.optional(v.string()),
    milestone: v.optional(
      v.object({
        title: v.string(),
        description: v.optional(v.string()),
      }),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_courseId_order", ["courseId", "order"]),

  lessons: defineTable({
    courseId: v.id("courses"),
    levelId: v.id("courseLevels"),
    order: v.number(),
    title: v.string(),
    objective: v.optional(v.string()),
    contentBlocks: v.array(contentBlockValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_levelId_order", ["levelId", "order"]),

  lessonProgress: defineTable({
    userId: v.string(),
    courseId: v.id("courses"),
    lessonId: v.id("lessons"),
    status: v.union(
      v.literal("notStarted"),
      v.literal("inProgress"),
      v.literal("completed"),
    ),
    progress: v.optional(v.number()),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_userId_lessonId", ["userId", "lessonId"])
    .index("by_userId_courseId", ["userId", "courseId"]),

  courseProgress: defineTable({
    userId: v.string(),
    courseId: v.id("courses"),
    maxUnlockedLevelOrder: v.number(),
    currentLevelId: v.optional(v.id("courseLevels")),
    currentLessonId: v.optional(v.id("lessons")),
    updatedAt: v.number(),
  }).index("by_userId_courseId", ["userId", "courseId"]),

  assessments: defineTable({
    courseId: v.optional(v.id("courses")),
    levelId: v.optional(v.id("courseLevels")),
    lessonId: v.optional(v.id("lessons")),
    type: v.union(
      v.literal("placement"),
      v.literal("lesson"),
      v.literal("milestone"),
      v.literal("checkpoint"),
    ),
    title: v.string(),
    description: v.optional(v.string()),
    targetLevelId: v.optional(v.id("courseLevels")),
    passingScore: v.optional(v.number()),
    questions: v.array(assessmentQuestionValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_courseId", ["courseId"])
    .index("by_levelId", ["levelId"])
    .index("by_targetLevelId", ["targetLevelId"]),

  assessmentAttempts: defineTable({
    assessmentId: v.id("assessments"),
    userId: v.string(),
    status: v.union(v.literal("inProgress"), v.literal("completed")),
    answers: v.array(answerValidator),
    score: v.optional(v.number()),
    passed: v.optional(v.boolean()),
    levelResult: v.optional(v.string()),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_userId_assessmentId", ["userId", "assessmentId"]),

  learnerStats: defineTable({
    userId: v.string(),
    xp: v.number(),
    currentStreak: v.number(),
    longestStreak: v.number(),
    lastActiveDate: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),
});
