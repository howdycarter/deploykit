# Design — DeployKit skeleton engine

## Architecture

```
skel/
├── engine/
│   ├── machine.js      # challenge state machine (single source of state)
│   ├── clock.js        # the only timer in the system; pausable/extendable
│   ├── scoring.js      # XP, accuracy, assisted marking, boss-gate evaluation
│   ├── review.js       # spaced-review scheduling
│   └── store.js        # localStorage persistence, namespaced per app
├── ui/
│   ├── challenge.js    # renders any item type from pack data
│   ├── feedback.js     # aria-live feedback region, icon + text correctness
│   └── shell.js        # landmarks, skip link, focus management on transitions
└── pack-schema.json
```

The engine exposes one entry point: `createSession({ pack, overrides, mount })`. An app passes its content pack and rule overrides; the engine owns everything else. The engine never imports app code.

## State machine

States: `briefing → active → answered → feedback → scored`, with `timeout` (from `active`) landing in `feedback`, and `abandon` returning to `briefing`. Boss mode is a session flag, not a separate machine: it locks the `hint` event and the AI-help affordance at the machine level, so no UI bug can leak a hint into a boss round.

Every transition emits `{ from, to, itemId }` to the shell, which runs the focus-management and live-announcement steps required by the accessibility steering file.

## Scoring model

| Type | Base XP | Notes |
|---|---|---|
| quiz | 10 | multiple choice / short answer |
| predict | 15 | predict program output or behavior |
| parsons | 20 | reorder scrambled code fragments |
| order | 20 | order steps of a process |
| make | 30 | write or fix the thing |
| boss | 50 | unaided, per item in a boss round |

Assisted items (any hint used) award floor(base / 2) and are excluded from boss-gate math. Track accuracy = unaided correct / unaided attempted. Boss gate: a boss round at ≥ 80% with zero assisted items clears the track.

Property-based tests pin the invariants: XP ≥ 0 always; accuracy ∈ [0, 1]; assisted items never count as unaided; state machine never reaches `scored` without passing through `answered` or `timeout`.

## Content pack schema (summary)

```json
{
  "track": "React",
  "version": 1,
  "items": [
    {
      "id": "react-01",
      "type": "learn | quiz | predict | parsons | order | make | boss | completion",
      "title": "string",
      "prompt": "string",
      "code": "string, optional",
      "options": ["string"],
      "fragments": ["string, parsons/order only"],
      "answer": "index, ordered id list, or reference text by type",
      "explanation": "string",
      "hints": ["string, at least one for challenges"]
    }
  ]
}
```

## Correctness and error handling
- Invalid pack → load refused, all errors reported by item id before any rendering.
- Corrupt or missing saved state → session starts fresh; the bad state is discarded, never partially applied.
- Timer expiry is a first-class event, not an exception.

## Testing strategy
- Unit + property-based tests for `scoring.js` and `machine.js` invariants.
- Pack validation tests run against every shipped pack.
- Manual accessibility verification per the steering file (keyboard walkthrough, reduced motion, 200% zoom) recorded in `tasks.md` before either app is called done.

## Build decision (Dec 3, 2026) — gate denominator

The shipped packs each define ONE run that mixes two corpus tracks (App 1:
TypeScript + APIs & Systems; App 2: FDE Judgment + Interview Prep). The boss
gate's denominator is the pack's core run — five items, four unaided correct
unlocks — per the build plan's scope cut, because each app ships exactly one
boss and the 4-of-5 boundary is the demonstrable form of the ≥80% rule.
Per-track accuracy is still computed and reported separately (design formula:
unaided correct / unaided attempted) in the engine summary and each app's
debrief; it informs the learner without fragmenting the single gate.
