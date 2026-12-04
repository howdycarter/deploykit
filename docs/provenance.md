# Provenance — what is new, what is reused

Per the Kiroween new-projects rule: the work submitted was built during the
submission period (Oct 30 – Dec 4, 2026). Pre-existing work incorporated
into the project is disclosed here, in the repo README, and in each app's
About view.

## Built fresh during the window

- The DeployKit skeleton: `skel/engine/` (state machine, scoring, boss
  gate, spaced review, calibration, persistence), `skel/ui/` (shared
  accessible renderer and shell CSS), `skel/pack-schema.json` and the pack
  validator.
- Both applications: `apps/code-reading/` and `apps/client-simulation/`
  (entry points, skins, pack files in the DeployKit pack format).
- The `.kiro` specs, steering, and hooks (authored Nov 30, 2026, before
  the implementation).
- The test suite, the pack builder (`tools/build-packs.mjs`), all
  documentation, and — for App 2 — the per-choice client consequences and
  stakeholder constraints, written for this entry.
- For App 1, the "decisive detail" line attached to each challenge.

## Reused content (disclosed)

Challenge prompts, code excerpts, answer choices, correct answers, hints,
and explanations were adapted from the author's own pre-existing FDE
learning game (36 challenges + 7 learn cards across 7 tracks, written
before the hackathon; source: the game's `ROUNDS` table). The pack builder
maps each shipped item to its corpus source via the `sourceId` field in
each `pack.json`:

- App 1 (TypeScript + APIs & Systems): predict-the-output (TypeScript),
  "Match the value to the declared type", "Check a use against the
  contract", "Read an API contract", "Design an integration under
  constraints", and the boss — the API contract item's built-in re-test
  surface ("The webhook for a job never arrives"), shipped as the
  incident-diagnosis boss.
- App 2 (FDE Judgment + Interview Prep): "Scope a POC under a clock",
  "Run the customer room", "Define an epic correctly", "Separate ease
  from enforcement", "Place ownership where it scales", and the boss —
  "Integrate the whole corpus" (the interview panel item).

The original game's engine logic was re-specified, not copied: DeployKit's
engine is a fresh implementation of the rules the corpus design implied
(unaided boss gate, assisted marking, spaced review), written against the
`.kiro` skeleton-engine spec.
