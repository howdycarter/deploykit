# App 1 — Read the Room, Read the Code

Code-reading challenges on the DeployKit skeleton. Shipped scope (the plan's
deliberate cut): one run of five core challenges plus an incident boss, drawn
from the TypeScript and APIs & Systems tracks of the author's FDE learning
game — predict the output, find the type error, check a use against the
contract, read an API contract, design the integration. The boss is the
incident every integration eventually meets: the webhook never arrives.

Spec: `/.kiro/specs/app-code-reading/`. Content: `pack.json` in this folder,
validated against `skel/pack-schema.json`. Run: serve the REPO ROOT with any
static file server and open `/apps/code-reading/` (the app imports the shared
engine from `/skel/`).
