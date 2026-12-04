// Build the two DeployKit content packs from the pre-existing FDE learning-game
// corpus (~/workspace/ts-spaces/learning-game/index.html, var ROUNDS).
// Content reuse is disclosed in README.md and docs/provenance.md per the
// Kiroween "new projects" rule. Run: node tools/build-packs.mjs <path-to-game-index.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gamePath = process.argv[2];
if (!gamePath) { console.error('usage: node tools/build-packs.mjs <game index.html>'); process.exit(1); }
const html = readFileSync(gamePath, 'utf8');
const start = html.indexOf('var ROUNDS=[');
const end = html.indexOf('];', start);
const ROUNDS = eval(html.slice(start + 'var ROUNDS='.length, end + 1)); // author's own content file

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function find(track, type, subgoalPart) {
  const it = ROUNDS.find(r => r.track === track && r.type === type && (r.subgoal || '').includes(subgoalPart));
  if (!it) throw new Error(`corpus item not found: ${track}/${type}/${subgoalPart}`);
  return it;
}
function toItem(it, id, role, extra = {}) {
  return {
    id,
    sourceId: `corpus:${slug(it.track)}-${slug(it.subgoal || it.title || it.type)}`,
    role,
    type: role === 'boss' ? 'boss' : it.type,
    track: it.track,
    prompt: it.q,
    code: it.code || null,
    choices: it.options.map((text, i) => ({ id: String.fromCharCode(97 + i), text })),
    answerId: String.fromCharCode(97 + it.correct),
    hint: it.plain || '',
    explanation: it.explain || '',
    ...extra,
  };
}
function variantItem(it, id, role, extra = {}) {
  // A corpus "variant" is the item's built-in re-test surface; shipped here as
  // its own challenge (the incident-diagnosis boss in App 1).
  const v = it.variant;
  if (!v) throw new Error('no variant on ' + (it.subgoal || it.type));
  return {
    id,
    sourceId: `corpus:${slug(it.track)}-${slug(it.subgoal || '')}-retest`,
    role,
    type: role === 'boss' ? 'boss' : it.type,
    track: it.track,
    prompt: v.q,
    code: v.code || null,
    choices: v.options.map((text, i) => ({ id: String.fromCharCode(97 + i), text })),
    answerId: String.fromCharCode(97 + v.correct),
    hint: it.plain || '',
    explanation: v.explain || '',
    ...extra,
  };
}

// ---------- App 1: Read the Room, Read the Code (TypeScript + APIs & Systems)
const tsPredict = find('TypeScript', 'predict', 'Trace values');
const tsTypeErr = find('TypeScript', 'quiz', 'Match the value');
const tsValidUse = find('TypeScript', 'quiz', 'Check a use');
const apiAsync = find('APIs & Systems', 'quiz', 'Read an API contract');
const apiDesign = find('APIs & Systems', 'quiz', 'Design an integration');
const codePack = {
  schemaVersion: 1,
  packId: 'code-reading-core',
  packVersion: '1.0.0',
  appId: 'code-reading',
  title: 'Read the Room, Read the Code — Core Run',
  items: [
    toItem(tsPredict, 'cr-01', 'core', { decisiveLine: 'const label = `Count: ${count}`; — the template reads the value count holds NOW, after line 2 replaced it.' }),
    toItem(tsTypeErr, 'cr-02', 'core', { decisiveLine: 'const age: number = "36"; — the quotes make it a string; the declared type refuses it.' }),
    toItem(tsValidUse, 'cr-03', 'core', { decisiveLine: 'title is required, subtitle? is optional, variant must stay inside the union.' }),
    toItem(apiAsync, 'cr-04', 'core', { decisiveLine: '202 means accepted, not finished — the result arrives by webhook, not in the response body.' }),
    toItem(apiDesign, 'cr-05', 'core', { decisiveLine: 'Data residency and audit logging are decided before the first LLM call, not after.' }),
    variantItem(apiAsync, 'cr-boss', 'boss', { decisiveLine: 'A missing webhook is a normal failure mode: poll status with backoff, time out visibly, retry idempotently.' }),
  ],
};

// ---------- App 2: Onsite — The Client Simulation (FDE Judgment + Interview Prep)
const C = (a, b, c, d) => ({ a, b, c, d });
const fdeEpic = find('FDE Judgment', 'quiz', 'Define an epic');
const fdeEase = find('FDE Judgment', 'quiz', 'Separate ease');
const fdeOwn = find('FDE Judgment', 'quiz', 'Place ownership');
const intPoc = find('Interview Prep', 'quiz', 'Scope a POC');
const intRoom = find('Interview Prep', 'quiz', 'Run the customer room');
const intBoss = find('Interview Prep', 'boss', 'Integrate');
const onsitePack = {
  schemaVersion: 1,
  packId: 'onsite-core',
  packVersion: '1.0.0',
  appId: 'client-simulation',
  title: 'Onsite: The Client Simulation — One Pilot, Five Decisions',
  items: [
    toItem(intPoc, 'os-01', 'core', {
      constraint: 'Five days, a vague problem, and a sponsor who wants a number.',
      consequences: C(
        'Day 5 arrives with half a platform and nothing measurable. The sponsor kills the pilot.',
        'The client gets one working slice against a number they agreed to. The pilot earns its extension.',
        'Polished slides, no evidence. The room nods and nothing changes on the floor.',
        'You ship the loudest voice\u2019s feature. The actual bottleneck is still there, now with a witness.'),
    }),
    toItem(intRoom, 'os-02', 'core', {
      constraint: 'Sponsor wants speed, users want no change, IT wants a security review first.',
      consequences: C(
        'You build fast and IT freezes the launch. Speed bought you a standoff.',
        'The conflict is named, sequenced, and written down. Each party can see what they got and what it cost.',
        'Users find a finished tool they never agreed to. Adoption is zero and trust is spent.',
        'Sales promises a date nobody staffed. The room stops believing your checkpoints.'),
    }),
    toItem(fdeEpic, 'os-03', 'core', {
      constraint: 'The plan you inherit mixes features, chunks, and containers at one level.',
      consequences: C(
        'Every feature floats alone. Nothing groups related work, so the whole falls apart between the pieces.',
        'Stories roll up into epics, epics into the initiative. The client can see scope at every level.',
        'A design file is not a work container. The plan still has no structure.',
        'A release is an event, not a plan. The chunks are still missing.'),
    }),
    toItem(fdeEase, 'os-04', 'core', {
      constraint: 'A teammate declares the standard adopted because a skill now exists.',
      consequences: C(
        'Speed was never the claim. The standard is still unproven either way.',
        'You ask what check would fail if the skill were ignored. Silence — so you add the eval before claiming adoption.',
        'The language the skill is written in proves nothing about whether anyone follows it.',
        'There is a flaw, and it is the missing proof: ease is not enforcement.'),
    }),
    toItem(fdeOwn, 'os-05', 'core', {
      constraint: 'Every component and eval question is queuing on one person: you.',
      consequences: C(
        'The queue becomes the roadmap. When you are out, the system stops.',
        'The library team owns the system; you bridge product, design, and engineering and can check the code. It scales past you.',
        'Improvisation in five directions. The design system forks by Friday.',
        'Ownership in one tool, held by one role, still leaves engineering and product unbridged.'),
    }),
    toItem(intBoss, 'os-boss', 'boss', {
      constraint: 'Final call: the panel wants architecture, safety, and proof it works — in one answer.',
      consequences: C(
        'Fine-tuning first, evidence later. The panel hears a demo plan, not a deployment plan.',
        'Integration inside their limits, deterministic guardrails, human approval on agent steps, an eval bar set before launch, and a business metric the customer agreed to. That is the whole job in one answer.',
        'A demo the customer likes is not a system their customers can rely on.',
        'Self-evaluating models and framework defaults are not a safety story. The panel writes that down.'),
    }),
  ],
};

for (const [pack, rel] of [[codePack, 'apps/code-reading/pack.json'], [onsitePack, 'apps/client-simulation/pack.json']]) {
  writeFileSync(join(root, rel), JSON.stringify(pack, null, 2) + '\n');
  console.log('wrote', rel, '—', pack.items.length, 'items');
}
