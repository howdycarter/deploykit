# Design — App 2: Onsite, The Client Simulation

## Composition
Pure override app: `apps/client-simulation/` contains `index.html`, `app.js`, `skin.css`, and `packs/` (two JSON packs). Imports the engine from `skel/`; changes no engine file. Together with App 1, this app is the Skeleton Crew proof: the category asks for two distinct applications on one foundation, and the only shared code here is the skeleton itself.

## What differs from App 1 (the versatility argument)
| Dimension | App 1 — Code Reading | App 2 — Client Simulation |
|---|---|---|
| Content | Code snippets, predict/parsons/quiz | Situation briefs, decision scenarios |
| Default timing | Boss rounds timed | Untimed by default |
| Feedback | Correct answer + explanation | Debrief: what good looks like |
| Calibration | Per round | Per scenario |
| Skin | Workshop bench, mono-forward | Field notes, serif briefs |
| Boss shape | Single unaided round | Two-step: call, then complication |

## Scenario item shape
Scenario items use the standard pack schema with two conventions: `prompt` holds the situation brief followed by the decision question, and boss items carry a `followUp` payload ({ prompt, options, answer, explanation }) that the engine reveals after the first answer is scored. The follow-up convention is pack data plus one app-level rendering override — deliberately not an engine change, to keep the skeleton honest.

## Skin
"Field notes": warm paper background, serif display type for situation briefs, ink-toned UI. Both light and a low-light variant, verified against accessibility steering contrast minimums.

## Content port
Same port process as App 1: FDE Judgment (6) and Interview Prep (6) items mapped to the pack schema, debrief paragraphs authored at port time for every scenario item, disclosure in README and About view.
