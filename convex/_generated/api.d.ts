/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as assessments from "../assessments.js";
import type * as attempts from "../attempts.js";
import type * as checkpoints from "../checkpoints.js";
import type * as constants from "../constants.js";
import type * as courses from "../courses.js";
import type * as dev from "../dev.js";
import type * as helpers from "../helpers.js";
import type * as lessons from "../lessons.js";
import type * as levels from "../levels.js";
import type * as profiles from "../profiles.js";
import type * as progress from "../progress.js";
import type * as seedCourse from "../seedCourse.js";
import type * as stats from "../stats.js";
import type * as statsHelpers from "../statsHelpers.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  assessments: typeof assessments;
  attempts: typeof attempts;
  checkpoints: typeof checkpoints;
  constants: typeof constants;
  courses: typeof courses;
  dev: typeof dev;
  helpers: typeof helpers;
  lessons: typeof lessons;
  levels: typeof levels;
  profiles: typeof profiles;
  progress: typeof progress;
  seedCourse: typeof seedCourse;
  stats: typeof stats;
  statsHelpers: typeof statsHelpers;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
