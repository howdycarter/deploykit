# Requirements — App 1: Read the Room, Read the Code

## Introduction
App 1 of DeployKit. A code-reading trainer for software and design professionals moving into forward deployed engineering: read unfamiliar code fast, predict what it does, spot where it breaks. It is the skeleton engine plus code-focused content packs, rule overrides, and a skin — no engine forks.

## Content
Five packs adapted (with disclosure) from the author's FDE learning game corpus:
- **React** (9 items) — components, props, JSX, rendering
- **TypeScript** (7 items) — types as contracts, unions, reading compiler errors
- **Python** (5 items) — services, scripts, tracebacks
- **APIs & Systems** (5 items) — requests, data flow, failure points
- **LLM Systems** (5 items) — RAG, retrieval, evals at reading level

31 items total: 26 challenges + 5 learn cards (final split confirmed at content-port time). Item types lean on `predict`, `parsons`, and `quiz`: most challenges show real code first and ask questions about it.

## Requirements

### Requirement 1: Code-first presentation
**User story:** As a learner, I want the code in front of me before the question, so the skill being trained is reading, not recall.
Acceptance criteria:
1. Every challenge SHALL present its code snippet (where the item has one) above the prompt.
2. Code SHALL be rendered as selectable text with contrast-compliant syntax coloring in both light and dark skin variants.

### Requirement 2: Rule overrides
Acceptance criteria:
1. Predict and parsons items SHALL be weighted first in round ordering (reading before recall).
2. The boss round for each track SHALL be timed by default (timers still adjustable per the skeleton's accessibility contract).

### Requirement 3: Skin
Acceptance criteria:
1. The skin SHALL read as a workshop tool: dense, calm, mono-forward, light and dark variants, both meeting the accessibility steering contrast rules.

### Requirement 4: Disclosure
Acceptance criteria:
1. The app's About view SHALL state that challenge content was adapted from the author's pre-existing FDE learning game, per the hackathon disclosure rule.
