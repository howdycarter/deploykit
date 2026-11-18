# skel/ — the DeployKit skeleton engine

The shared foundation both apps are built on. Spec: `/.kiro/specs/skeleton-engine/`.

- `engine/` — state machine, clock, scoring, spaced review, persistence
- `ui/` — accessible challenge components, feedback region, shell
- `pack-schema.json` — the content pack contract every app validates against

Rule: the engine never imports from an app. Apps import the engine and supply a content pack, rule overrides, and a skin.
