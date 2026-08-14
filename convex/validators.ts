import { v } from "convex/values";

export const onboardingStatusValidator = v.union(
  v.literal("notStarted"),
  v.literal("inProgress"),
  v.literal("completed"),
);

export const timelineValidator = v.object({
  targetDate: v.optional(v.string()),
  intendedDurationWeeks: v.optional(v.number()),
  dailyMinutes: v.optional(v.number()),
});

export const commitmentValidator = v.object({
  frequency: v.optional(
    v.union(
      v.literal("daily"),
      v.literal("weekdays"),
      v.literal("weekly"),
      v.literal("flexible"),
    ),
  ),
  sessionsPerWeek: v.optional(v.number()),
});

export const learningPreferencesValidator = v.object({
  preferredFormats: v.optional(v.array(v.string())),
  theoryVsPractice: v.optional(v.number()),
  audioPreference: v.optional(v.boolean()),
});

const choiceOptionValidator = v.object({
  id: v.string(),
  text: v.string(),
});

export const contentBlockValidator = v.union(
  v.object({
    id: v.string(),
    type: v.literal("theory"),
    title: v.optional(v.string()),
    markdown: v.string(),
  }),
  v.object({
    id: v.string(),
    type: v.literal("multipleChoice"),
    prompt: v.string(),
    options: v.array(choiceOptionValidator),
    correctOptionId: v.string(),
    explanation: v.optional(v.string()),
  }),
  v.object({
    id: v.string(),
    type: v.literal("dialogue"),
    title: v.optional(v.string()),
    lines: v.array(
      v.object({
        speaker: v.string(),
        text: v.string(),
        translation: v.optional(v.string()),
      }),
    ),
  }),
  v.object({
    id: v.string(),
    type: v.literal("vocabulary"),
    items: v.array(
      v.object({
        term: v.string(),
        translation: v.string(),
        example: v.optional(v.string()),
      }),
    ),
  }),
  v.object({
    id: v.string(),
    type: v.literal("audio"),
    title: v.optional(v.string()),
    sourceUrl: v.optional(v.string()),
    transcript: v.optional(v.string()),
    durationSeconds: v.optional(v.number()),
  }),
  v.object({
    id: v.string(),
    type: v.literal("practice"),
    prompt: v.string(),
    instructions: v.optional(v.string()),
    sampleAnswer: v.optional(v.string()),
  }),
);

export const assessmentQuestionValidator = v.object({
  id: v.string(),
  type: v.literal("multipleChoice"),
  prompt: v.string(),
  options: v.array(choiceOptionValidator),
  correctOptionId: v.string(),
});

export const answerValidator = v.object({
  questionId: v.string(),
  answer: v.any(),
});

export const profileFields = {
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
};

export const profileUpdateFields = {
  targetLanguage: v.optional(v.string()),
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
};
