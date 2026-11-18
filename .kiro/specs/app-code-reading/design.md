# Design — App 1: Read the Room, Read the Code

## Composition
Pure override app: `apps/code-reading/` contains `index.html` (shell mount), `app.js` (engine wiring + overrides), `skin.css`, and `packs/` (five JSON packs). It imports the engine from `skel/` and changes no engine file.

## Overrides
- Round ordering: `predict` and `parsons` items surface before `quiz` items within a track round.
- Boss rounds: timer on by default (still pausable/extendable/disable-able per the skeleton contract).
- XP table: inherited unchanged from the skeleton.

## Skin
"Workshop bench": light and dark variants, mono-forward type for code, restrained accent color, both variants verified against the accessibility steering contrast minimums (4.5:1 text, 3:1 UI, 3:1 focus indicator).

## Content port
Source items live in the author's FDE learning game (single-file build, items embedded as JS data with track/type/prompt/code/hints fields). The port maps each source item to the pack schema in the skeleton design: source `q` → `prompt`, source answer/explanation preserved, at least one hint per challenge guaranteed (authored at port time where the source has none). Port is a data transformation, verified item-by-item against pack validation — the corpus is content reuse, disclosed in the repo README and the app's About view.
