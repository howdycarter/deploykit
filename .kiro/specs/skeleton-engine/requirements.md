# Requirements — DeployKit skeleton engine

## Introduction
The skeleton is a reusable challenge engine for skills training. It owns the challenge loop, timing, scoring, progression rules, and accessibility behavior. Applications supply content packs, rule overrides, and a skin. The engine must be lean enough to read in one sitting and strict enough that two genuinely different apps can be built on it without engine edits.

## Glossary
- **Item**: one unit of content — a learn card or a challenge.
- **Challenge**: a scored item (types: quiz, predict, parsons, order, make, boss, completion).
- **Pack**: a JSON content file for one track, containing items.
- **Round**: a run of challenges within one track, in learn mode or boss mode.
- **Assisted**: an item the learner used a hint on. Assisted items are labeled and never count toward the unaided boss gate.

## Requirements

### Requirement 1: Challenge state machine
**User story:** As a learner, I want a predictable challenge flow, so that I always know where I am and what happens next.
Acceptance criteria:
1. The engine SHALL model every challenge as an explicit state machine with states: `briefing`, `active`, `answered`, `feedback`, `scored`.
2. The engine SHALL allow transitions only through defined events (`start`, `submit`, `reveal-feedback`, `advance`, `timeout`, `abandon`).
3. WHEN a state changes, the engine SHALL announce the change to the UI layer so focus management and live-region announcements (see accessibility steering) can run.
4. IF an invalid transition is attempted, the engine SHALL ignore it and log it, never corrupt the current state.

### Requirement 2: Timing
**User story:** As a learner under time pressure, I want the clock to be fair and adjustable, so that timing tests speed, not access.
Acceptance criteria:
1. The engine SHALL provide one clock module; all timing in the engine and both apps SHALL go through it.
2. Each challenge type SHALL have a default time budget, overridable per pack and per app.
3. The learner SHALL be able to pause, extend, or disable timers in settings at any time, including mid-round (WCAG 2.2.1).
4. WHEN a timer expires, the engine SHALL record the item as unanswered and move to feedback — never as a wrong answer.

### Requirement 3: Scoring
**User story:** As a learner, I want scoring that rewards unaided mastery, so that my progress means something.
Acceptance criteria:
1. Base XP by item type: quiz 10, predict 15, parsons 20, order 20, make 30, boss item 50.
2. XP SHALL never be negative, and a track's accuracy SHALL always be between 0 and 1 (property-tested invariants).
3. WHEN a hint is used on an item, the engine SHALL mark the item assisted and award at most half XP for it.
4. The engine SHALL track per-track accuracy and per-item history for spaced review.

### Requirement 4: Boss gate
**User story:** As a learner, I want a real mastery check per track, so that clearing a track proves I can do it alone.
Acceptance criteria:
1. A track SHALL be cleared only by a boss round scoring at least 80% with zero assisted items.
2. In boss mode, the engine SHALL lock hints and any AI help.
3. IF a boss attempt fails, the engine SHALL require at least one spaced-review cycle before the next attempt.

### Requirement 5: Spaced review and calibration
**User story:** As a learner, I want missed material to come back, so that gaps close instead of hiding.
Acceptance criteria:
1. The engine SHALL schedule missed or assisted items for review in later sessions.
2. After each round, the engine SHALL ask for a confidence self-rating and SHALL display calibration (confidence vs actual accuracy) alongside accuracy.

### Requirement 6: Content packs
**User story:** As an app author, I want to define an app as data, so that a new app or track needs no engine code.
Acceptance criteria:
1. Packs SHALL be JSON validated against `skel/pack-schema.json`.
2. Every challenge SHALL carry: id, track, type, prompt, payload (options / code / fragments as its type needs), answer, explanation, and at least one hint.
3. The engine SHALL refuse to load an invalid pack and SHALL report every validation error by item id.

### Requirement 7: Accessibility contract
**User story:** As a learner using a keyboard, screen reader, or reduced-motion settings, I want the same challenge as everyone else.
Acceptance criteria:
1. The engine's UI components SHALL satisfy every rule in `.kiro/steering/accessibility.md`.
2. Correctness feedback SHALL be delivered via a polite aria-live region with icon + text, never color alone.
3. The engine SHALL respect `prefers-reduced-motion` for every transition it triggers.
