# DeployKit

A spec-driven challenge-engine skeleton — lean enough to read in one sitting, flexible enough to carry very different training apps — with accessibility baked into the bones, not bolted on.

Built for **Kiroween 2026, Skeleton Crew category**.

## The skeleton

`skel/` is the engine: a challenge state machine (briefing → active → answered → feedback → scored), timed scoring with a hint system that marks assisted work, an unaided boss gate (clear a track at 80% or better with hints locked), spaced review, and a calibration self-rating. Challenges are data, not code: an app is a content pack (JSON), a set of rule overrides, and a skin.

Accessibility is part of the skeleton contract: WCAG 2.2 AA defaults, full keyboard navigation, managed focus on every state change, an aria-live feedback region, reduced-motion support, and timers that can be paused or extended. See `.kiro/steering/accessibility.md` — the steering file every build in this repo runs under — and the agent hook in `.kiro/hooks/` that checks it.

## The two applications

| App | Folder | What it is |
|---|---|---|
| **Read the Room, Read the Code** | `apps/code-reading/` | Code-reading challenges for engineers moving into forward deployed work: React, TypeScript, Python, APIs & Systems, LLM Systems. Read unfamiliar code, predict what it does, spot what breaks. |
| **Onsite: The Client Simulation** | `apps/client-simulation/` | Client-simulation challenges on the same engine: triage a panicked stakeholder request, catch the wrong assumption, choose the next move under time pressure. FDE Judgment and Interview Prep packs, scenario rules, a different skin. |

Same bones. Two genuinely different applications: different content packs, different rule emphasis, different UI.

## Built with Kiro

This project was built spec-first in Kiro. The `/.kiro` directory at the root of this repo is the real working record:

- `.kiro/specs/` — requirements, design, and task lists for the skeleton and both apps
- `.kiro/steering/` — product, tech, structure, and accessibility steering that governed every generated file
- `.kiro/hooks/` — agent hooks, including the accessibility check that runs on component edits

## Disclosure

The challenge content was adapted from the author's pre-existing FDE (forward deployed engineer) learning game — 36 challenges across 7 tracks, written before the hackathon. The DeployKit skeleton, both applications, and all code in this repo were designed and built fresh during the Kiroween submission window (Oct 30 – Dec 4, 2026); the earlier material was reused as content and design source only, and is disclosed here per the hackathon rules.

## Run it

Each app is a static site. Serve its folder with any static file server, e.g.:

```
npx serve apps/code-reading
npx serve apps/client-simulation
```

## License

MIT — see `LICENSE`.
