# Structure steering — DeployKit

## Repo layout (fixed — the category requires two distinct app folders)

```
/
├── .kiro/                  # specs, steering, hooks — NEVER gitignored
├── skel/                   # the skeleton engine (shared, app-agnostic)
│   ├── engine/             # state machine, clock, scoring, review scheduler
│   ├── ui/                 # accessible challenge components
│   └── pack-schema.json    # content pack schema
├── apps/
│   ├── code-reading/       # App 1: Read the Room, Read the Code
│   │   ├── index.html
│   │   ├── app.js          # engine wiring + rule overrides
│   │   ├── skin.css
│   │   └── packs/          # React, TypeScript, Python, APIs & Systems, LLM Systems
│   └── client-simulation/  # App 2: Onsite — The Client Simulation
│       ├── index.html
│       ├── app.js
│       ├── skin.css
│       └── packs/          # FDE Judgment, Interview Prep
├── LICENSE
└── README.md
```

## Rules
- Shared behavior goes in `skel/`; app-specific behavior goes in the app's folder as overrides, never as a fork of engine code.
- A third app must be addable by creating one folder under `apps/` with a pack, overrides, and a skin — zero engine edits. If a change breaks that test, the change is wrong.
- Content packs are pure data (JSON). No executable code inside a pack.
