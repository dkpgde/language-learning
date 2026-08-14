# Language Learning MVP Backend

A standalone Convex backend for the language-learning MVP.

## Frontend-facing contracts

- `levels.listByCourse()` adds `isUnlocked`, `isCurrent`, and `isCompleted` to every level.
- Every lesson `contentBlock` has a stable string `id`.
- Assessment queries omit `correctOptionId`; scoring remains server-authoritative.
- `attempts.submit()` returns `{ score, passed, newlyUnlockedLevelId? }`.
- `progress.getCourseProgress()` reports lesson completion separately from the highest unlocked level.
