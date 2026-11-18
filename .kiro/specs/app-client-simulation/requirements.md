# Requirements — App 2: Onsite, The Client Simulation

## Introduction
App 2 of DeployKit. A client-simulation trainer on the same skeleton engine as App 1: the learner is dropped into forward deployed field situations — a panicked stakeholder, a wrong assumption in the room, a production surprise — and has to choose the next move. Same bones as the code-reading app; different content, different rule emphasis, different skin. No engine forks.

## Content
Two packs adapted (with disclosure) from the author's FDE learning game corpus:
- **FDE Judgment** (6 items) — field discovery, scoping, saying no well, handover
- **Interview Prep** (6 items) — scenario and boss re-test items, including production-incident follow-ups ("the eval pass rate dropped after the customer's data changed — your answer?")

12 items total. Scenario items present a situation brief first, then a decision. Boss items are multi-step: an initial call, then a follow-up complication.

## Requirements

### Requirement 1: Scenario-first presentation
**User story:** As a learner, I want the situation before the decision, so the skill trained is judgment in context, not trivia.
Acceptance criteria:
1. Every scenario item SHALL present a situation brief (who, what just happened, what is at stake) before the decision prompt.
2. Boss items SHALL support a scripted follow-up: after the first answer, a complication is revealed and the learner answers again; both answers are scored.

### Requirement 2: Rule overrides
Acceptance criteria:
1. Rounds SHALL be untimed by default (judgment over speed); timers remain available in settings per the skeleton contract.
2. Feedback SHALL include a "what good looks like" debrief paragraph per item, written in the mentor voice defined in the product steering file.
3. The calibration self-rating SHALL be shown after every scenario, not only at round end — judgment calibration is this app's core metric.

### Requirement 3: Skin
Acceptance criteria:
1. The skin SHALL be visually distinct from App 1 at a glance: a field-notes aesthetic (warm paper tones, serif display type for briefs), meeting every accessibility steering rule including contrast in both variants.

### Requirement 4: Disclosure
Acceptance criteria:
1. The app's About view SHALL state that scenario content was adapted from the author's pre-existing FDE learning game, per the hackathon disclosure rule.
