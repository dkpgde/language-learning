# Language Learning MVP Backend

A standalone Convex backend for the language-learning MVP. Authentication and AI-generated content are intentionally out of scope; public functions currently act as the stable development user `demo-user`.

## Start locally

```bash
npm install
npm run dev
```

On first run, Convex will offer to create either an anonymous local deployment or a cloud development project. Once the deployment is running, seed the complete demo state:

```bash
npm run seed
```

The seed is idempotent and creates the demo learner automatically. To remove all learner-owned demo data:

```bash
npm run reset
```

## Demo state

- Six ordered levels with three lessons each
- Level 1 completed
- Level 2 unlocked and in progress
- Levels 3–6 locked, each with a jump-ahead checkpoint
- Milestone assessments, lesson progress, XP, and streak data

All public functions live in the `convex/` directory and follow the API groups in the implementation specification.

## Frontend-facing contracts

- `levels.listByCourse()` adds `isUnlocked`, `isCurrent`, and `isCompleted` to every level.
- Every lesson `contentBlock` has a stable string `id`.
- Assessment queries omit `correctOptionId`; scoring remains server-authoritative.
- `attempts.submit()` returns `{ score, passed, newlyUnlockedLevelId? }`.
- `progress.getCourseProgress()` reports lesson completion separately from the highest unlocked level.
