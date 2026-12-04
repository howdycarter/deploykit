# How Kiro was used — DeployKit

DeployKit was built **spec-first**. The `/.kiro` directory at the repo root is
the working record: specs, steering, and hooks were written before the
implementation (stand-up commit, Nov 30, 2026) and the code was built to
satisfy them, requirement by requirement. This document maps each Kiro
surface to what it actually did — including the surfaces that went unused,
because an accurate record is worth more than a long one.

## Spec-driven development (the core of the build)

Three specs live in `.kiro/specs/`, each with requirements, design, and tasks:

- `skeleton-engine/` — the contract both apps obey. Its requirements are
  written as testable acceptance criteria, and the shipped engine traces to
  them one by one: the five-state machine and its event set (Req 1), the
  single clock with adjustable timing and timeout = unanswered (Req 2),
  XP by type with assisted capped at half (Req 3), the ≥80% unaided boss
  gate with hints locked in boss mode and a review cycle after a failed
  attempt (Req 4), spaced review + calibration (Req 5), the pack contract
  with validation errors by item id (Req 6), and the accessibility contract
  (Req 7).
- `app-code-reading/` and `app-client-simulation/` — one spec per
  application, including each app's disclosure requirement (an in-app About
  view), which both apps satisfy on their home screens.

The worked example the judges can verify in under a minute: the boss-gate
rule. Requirement 4 says a track clears only at ≥80% unaided with zero
assisted items. The engine derives the denominator from the pack's core
items, the test suite pins the exact boundary (4 of 5 unlocks, 3 of 5 does
not, one hint + four unaided correct still unlocks), and the live apps show
the same arithmetic in their debriefs. Requirement → design decision →
implementation → test → visible behavior, all in the repo.

## Steering docs

Four steering files governed every generated file: `product.md`, `tech.md`,
`structure.md`, and `accessibility.md`. The accessibility steering is the
one with teeth: it is written as testable rules (focus moves to the new
heading on every state change, correctness is icon + text never color
alone, timers are pausable/disableable and never a gate, code is real text
with horizontal scroll). The shared UI in `skel/ui/` implements those rules
once, so both apps inherit them; the verification section of the README
records the keyboard-only and reduced-motion passes.

## Agent hooks

`.kiro/hooks/` ships two hook definitions from the stand-up:
`accessibility-check.kiro.hook` (fires on UI edits) and
`pack-validation.kiro.hook`. The pack validator the hook names is real and
runs three ways: as a CLI (`npm run validate`), inside the test suite, and
in each app at load time — an invalid pack renders its errors by item id
instead of starting. During the build it caught the contract before any
content shipped against it.

## Testing

The plan called for property-based testing of the gate/hint/review
invariants. What shipped is a deterministic, seeded randomized invariant
suite (200 generated play sequences per run) plus targeted boundary tests,
in `tests/engine.test.mjs`, runnable with `npm test`: XP never negative,
accuracy always in [0, 1], assisted answers never count as unaided, repeat
submits never add credit, reviews never rewrite the recorded gate. It is
property-style testing with a fixed seed so failures reproduce exactly.

## Surfaces: used and unused, honestly

- **Kiro specs / steering / hooks (the `.kiro` directory): used** — they
  are the project's source of truth and predate the implementation.
- **Kiro CLI: installed, not driven.** The CLI was installed during the
  build window, but its account sign-in is the entrant's own step and was
  not completed in the build session, so no code in this repo is claimed
  as Kiro-agent-generated. The implementation was written by the entrant's
  engineering tooling working directly from the `.kiro` specs and steering,
  and an independent second model (ChatGPT/Codex) reviewed the finished
  engine against the same spec before submission — the review verdict and
  its findings are recorded in the build log below.
- **Kiro IDE / Web / Crew: not used** in this compressed build.
- **MCP: not used.** Pack validation and engine tests ran locally.
- **Kiro Powers: not used.**

## Build log (evidence)

- Nov 30, 2026 — stand-up commit: `.kiro` specs, steering, hooks, repo
  scaffold, LICENSE (MIT).
- Dec 3, 2026 — implementation commit: skeleton engine (`skel/engine/`),
  shared accessible UI (`skel/ui/`), both applications with validated
  content packs, test suite, pack builder tool.
- Dec 3, 2026 — independent review: ChatGPT/Codex (separate sessions on
  the team's Mac Mini, given the specs and the code, not the build
  history) audited the build in five passes. The first verdict was NOT
  ALIGNED with eight findings (boss retry skipping the required review,
  refresh losing the in-progress run, a failed boss that could leave no
  completable review, late answers scoring, a review restart that threw,
  a validator accepting schema-invalid packs, a gate pooled across
  tracks, missing timer-extend and post-round self-rating). All eight
  were fixed and regression-tested; later passes closed three
  refinements (same-day review availability, timer controls racing the
  deadline, session-restore crashes including saves from earlier
  builds). Fifth-pass verdict: **ALIGNED** — 20/20 tests passing in the
  reviewer's own run. A Claude review seat was attempted and is
  recorded as unavailable (CLI installed on the Mini, not logged in),
  so this build's consensus bench was builder + Codex.
- Dec 3, 2026 — end-to-end verification: scripted browser runs complete
  both apps (learn run → gate unlock → boss cleared) against the exact
  shipped files served locally, plus a keyboard-only walkthrough. The
  deployed GitHub Pages URLs serve byte-identical files (verified by
  fetch); the build sandbox's browser cannot reach public URLs, so the
  live click-through is the one check left to the reader's own browser.
