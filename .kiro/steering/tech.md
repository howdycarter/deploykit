# Tech steering — DeployKit

## Stack
- Static web apps: semantic HTML, modern CSS, vanilla JavaScript (ES modules). No framework, no build step, no backend. The skeleton's point is leanness; a dependency needs a written reason in the design doc before it is added.
- Content packs are JSON files validated against the pack schema in the skeleton spec (`.kiro/specs/skeleton-engine/design.md`).

## Architecture rules
- The engine (`skel/`) never imports from an app. Apps import the engine and supply: a content pack, rule overrides, and a skin (CSS custom properties + layout shell).
- Engine state lives in one explicit state machine module. No hidden globals; state transitions happen only through the machine's events.
- Persistence is localStorage only, namespaced per app (`deploykit.<app>.v1`). No accounts, no network calls, no analytics.
- Timers run through the engine's clock module so they can be paused, extended, or disabled (see accessibility steering — this is a correctness requirement, not a nicety).

## Testing
- Engine logic (scoring, state transitions, boss-gate evaluation, spaced-review scheduling) gets unit tests, including property-based tests for scoring invariants: XP is never negative, assisted items never count toward the unaided boss gate, and a track's accuracy is always between 0 and 1.
- Every content pack is validated in CI-style checks: schema-valid, every item has an answer and an explanation, every code snippet parses or is marked as intentionally broken.

## Code style
- Small modules, plain names, comments only where the why is not obvious.
- No code is committed that the author cannot explain line by line.
