// Engine tests — run: node --test tests/
// Covers the spec's acceptance criteria, including property-style randomized
// sequences over the gate / hint / review invariants (Requirements 3 & 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Session, dueReviewIds, bossAttemptAllowed, GATE_THRESHOLD } from '../skel/engine/engine.js';
import { validatePack } from '../skel/engine/validate-pack.js';

const codePack = JSON.parse(readFileSync(new URL('../apps/code-reading/pack.json', import.meta.url), 'utf8'));
const onsitePack = JSON.parse(readFileSync(new URL('../apps/client-simulation/pack.json', import.meta.url), 'utf8'));

function memStorage() {
  const m = new Map();
  return { read: (k) => m.get(k) ?? null, write: (k, v) => { v === '' ? m.delete(k) : m.set(k, v); } };
}
let clock = 1_000_000;
const now = () => clock;
function runLearn(pack, plan, storage) {
  // plan: per core item {hint?:bool, correct?:bool, confidence?:1|2|3}
  const s = new Session(pack, { mode: 'learn', storage, now, rand: () => 0.42 });
  s.start();
  for (const step of plan) {
    if (step.hint) s.useHint();
    if (step.confidence) s.setConfidence(step.confidence);
    const item = s.currentItem;
    s.submit(step.correct ? item.answerId : item.choices.find(c => c.id !== item.answerId).id);
    s.advance();
  }
  return s;
}

test('both shipped packs validate with zero errors', () => {
  assert.deepEqual(validatePack(codePack), []);
  assert.deepEqual(validatePack(onsitePack), []);
});

test('validator reports a bad answer reference by item id', () => {
  const bad = JSON.parse(JSON.stringify(codePack));
  bad.items[0].answerId = 'zzz';
  const errors = validatePack(bad);
  assert.ok(errors.some(e => e.includes('cr-01') && e.includes('answerId')));
});

test('4 of 5 unaided correct unlocks the boss gate (exactly 80%)', () => {
  const s = runLearn(codePack, [{ correct: true }, { correct: true }, { correct: true }, { correct: true }, { correct: false }], memStorage());
  const sum = s.summary();
  assert.equal(sum.unaidedCorrect, 4);
  assert.equal(sum.gateUnlocked, true);
});

test('3 of 5 unaided correct keeps the gate locked', () => {
  const s = runLearn(codePack, [{ correct: true }, { correct: true }, { correct: true }, { correct: false }, { correct: false }], memStorage());
  assert.equal(s.summary().gateUnlocked, false);
});

test('one hint + four unaided correct still unlocks (the demo path)', () => {
  const s = runLearn(onsitePack, [{ hint: true, correct: true }, { correct: true }, { correct: true }, { correct: true }, { correct: true }], memStorage());
  const sum = s.summary();
  assert.equal(sum.assistedCount, 1);
  assert.equal(sum.unaidedCorrect, 4);
  assert.equal(sum.gateUnlocked, true);
});

test('assisted correct earns at most half XP and no mastery credit', () => {
  const s = runLearn(codePack, [{ hint: true, correct: true }, { correct: false }, { correct: false }, { correct: false }, { correct: false }], memStorage());
  const sum = s.summary();
  assert.equal(sum.unaidedCorrect, 0);
  assert.ok(sum.xp <= 7, `assisted predict XP should be <= half of 15, got ${sum.xp}`);
});

test('hint is sticky across a persisted restore (refresh)', () => {
  const storage = memStorage();
  const s = new Session(codePack, { mode: 'learn', storage, now, rand: () => 0.42 });
  s.start();
  s.useHint();
  const restored = Session.restore(codePack, { mode: 'learn', storage, now });
  assert.equal(restored.currentRecord.assisted, true);
});

test('repeat submit cannot add credit', () => {
  const s = new Session(codePack, { mode: 'learn', storage: memStorage(), now, rand: () => 0.42 });
  s.start();
  const item = s.currentItem;
  assert.equal(s.submit(item.answerId), true);
  const xpAfterFirst = s.summary().xp;
  assert.equal(s.submit(item.answerId), false);
  assert.equal(s.summary().xp, xpAfterFirst);
});

test('timeout records unanswered, never wrong, and moves to feedback', () => {
  const s = new Session(codePack, { mode: 'learn', storage: memStorage(), now, rand: () => 0.42 });
  s.start();
  assert.equal(s.timeout(), true);
  assert.equal(s.currentRecord.status, 'unanswered');
  assert.equal(s.state, 'feedback');
});

test('boss mode locks hints; unaided correct clears; a failed boss requires a review cycle', () => {
  const storage = memStorage();
  runLearn(onsitePack, [{ correct: true }, { correct: true }, { correct: true }, { correct: true }, { correct: true }], storage);
  const boss = new Session(onsitePack, { mode: 'boss', storage, now, rand: () => 0.42 });
  boss.start();
  assert.equal(boss.useHint(), null);
  const item = boss.currentItem;
  boss.submit(item.choices.find(c => c.id !== item.answerId).id); // fail the boss
  boss.advance();
  assert.equal(boss.summary().bossCleared, false);
  assert.equal(bossAttemptAllowed(storage, 'client-simulation').allowed, false);
});

test('missed and assisted items are scheduled for review tomorrow; reviews cannot change the gate', () => {
  const storage = memStorage();
  const s = runLearn(codePack, [{ hint: true, correct: true }, { correct: false }, { correct: true }, { correct: true }, { correct: true }], storage);
  const gateBefore = Session.loadProgress(storage, 'code-reading').gate.unlocked;
  clock += 2 * 24 * 60 * 60 * 1000; // two days later
  const due = dueReviewIds(storage, 'code-reading', clock);
  assert.deepEqual(due.sort(), ['cr-01', 'cr-02']);
  const review = new Session(codePack, { mode: 'review', itemIds: due, storage, now, rand: () => 0.42 });
  review.start();
  while (!review._advancedPastEnd) {
    const item = review.currentItem;
    review.submit(item.answerId);
    review.advance();
  }
  assert.equal(Session.loadProgress(storage, 'code-reading').gate.unlocked, gateBefore);
});

test('boss lock is written at submit time, before the debrief (refresh cannot reopen a retry)', () => {
  const storage = memStorage();
  runLearn(onsitePack, [{ correct: true }, { correct: true }, { correct: true }, { correct: true }, { correct: true }], storage);
  const boss = new Session(onsitePack, { mode: 'boss', storage, now, rand: () => 0.42 });
  boss.start();
  const item = boss.currentItem;
  boss.submit(item.choices.find(c => c.id !== item.answerId).id);
  // Still on the feedback screen — no advance() — and the lock must already hold.
  assert.equal(boss.state, 'feedback');
  assert.equal(bossAttemptAllowed(storage, 'client-simulation').allowed, false);
});

test('a failed boss with nothing due queues the boss item for review, and one review cycle reopens the attempt', () => {
  const storage = memStorage();
  runLearn(onsitePack, [{ correct: true }, { correct: true }, { correct: true }, { correct: true }, { correct: true }], storage);
  const boss = new Session(onsitePack, { mode: 'boss', storage, now, rand: () => 0.42 });
  boss.start();
  const item = boss.currentItem;
  boss.submit(item.choices.find(c => c.id !== item.answerId).id);
  boss.advance();
  const due = dueReviewIds(storage, 'client-simulation', clock);
  assert.ok(due.includes(item.id), 'boss item should be due for review immediately');
  const review = new Session(onsitePack, { mode: 'review', itemIds: due, storage, now, rand: () => 0.42 });
  review.start();
  while (!review._advancedPastEnd) {
    const ri = review.currentItem;
    review.submit(ri.answerId);
    review.advance();
  }
  assert.equal(bossAttemptAllowed(storage, 'client-simulation').allowed, true);
});

test('validator refuses schema-invalid packs (schemaVersion, null title)', () => {
  const badVersion = JSON.parse(JSON.stringify(codePack));
  badVersion.schemaVersion = 2;
  assert.ok(validatePack(badVersion).some(e => e.includes('schemaVersion')));
  const badTitle = JSON.parse(JSON.stringify(codePack));
  badTitle.title = null;
  assert.ok(validatePack(badTitle).some(e => e.includes('title')));
});

test('a failed boss is completable today even when the only miss is queued for tomorrow', () => {
  const storage = memStorage();
  // 4/5 run: the one miss enters the review queue due in 1 day.
  runLearn(onsitePack, [{ correct: true }, { correct: true }, { correct: true }, { correct: true }, { correct: false }], storage);
  assert.equal(dueReviewIds(storage, 'client-simulation', clock).length, 0); // nothing due today
  const boss = new Session(onsitePack, { mode: 'boss', storage, now, rand: () => 0.42 });
  boss.start();
  const item = boss.currentItem;
  boss.submit(item.choices.find(c => c.id !== item.answerId).id);
  boss.advance();
  assert.equal(bossAttemptAllowed(storage, 'client-simulation').allowed, false);
  const due = dueReviewIds(storage, 'client-simulation', clock);
  assert.ok(due.length > 0, 'a review cycle must be completable the same day');
});

test('restore never throws: no saved review session returns null, a saved one restores its items', () => {
  const storage = memStorage();
  assert.equal(Session.restore(onsitePack, { mode: 'review', storage, now }), null);
  assert.equal(Session.restore(onsitePack, { mode: 'boss', storage, now }), null);
  // Save a review session, then restore it: the due-subset items come back.
  const progress = Session.loadProgress(storage, 'client-simulation');
  progress.review = { 'os-01': { dueAt: clock, stage: 0 } };
  storage.write('deploykit.client-simulation.progress', JSON.stringify(progress));
  const review = new Session(onsitePack, { mode: 'review', itemIds: ['os-01'], storage, now, rand: () => 0.42 });
  review.start();
  const restored = Session.restore(onsitePack, { mode: 'review', storage, now });
  assert.ok(restored);
  assert.deepEqual(restored.items.map(i => i.id), ['os-01']);
});

test('restore tolerates legacy saves written before the item list was persisted', () => {
  const storage = memStorage();
  // A third-build-era save: records and state, but no items field.
  const legacy = {
    state: 'active', index: 0, startedAt: clock, finishedAt: null, advancedPastEnd: false,
    records: { 'os-01': { itemId: 'os-01', status: 'pending', assisted: false, xp: 0, confidence: null, selectedId: null, startedAt: clock, elapsedMs: null } },
  };
  storage.write('deploykit.client-simulation.session.review', JSON.stringify(legacy));
  const restored = Session.restore(onsitePack, { mode: 'review', storage, now });
  assert.ok(restored, 'legacy review save should restore, not throw');
  assert.deepEqual(restored.items.map(i => i.id), ['os-01']);
  storage.write('deploykit.client-simulation.session.learn', JSON.stringify({ ...legacy, records: { 'os-01': legacy.records['os-01'], 'os-02': { ...legacy.records['os-01'], itemId: 'os-02' } } }));
  const restoredLearn = Session.restore(onsitePack, { mode: 'learn', storage, now });
  assert.ok(restoredLearn);
});

test('validator refuses unknown types, numeric ids, string budgets, and null items', () => {
  const mutate = (fn) => { const p = JSON.parse(JSON.stringify(codePack)); fn(p); return validatePack(p); };
  assert.ok(mutate(p => { p.items[0].type = 'essay'; }).some(e => e.includes('type')));
  assert.ok(mutate(p => { p.items[0].id = 42; }).some(e => e.includes('id')));
  assert.ok(mutate(p => { p.items[0].timeSeconds = '120'; }).some(e => e.includes('timeSeconds')));
  assert.ok(mutate(p => { p.items[0] = null; }).length > 0);
});

test('summary reports per-track accuracy alongside the run gate', () => {
  const s = runLearn(codePack, [{ correct: true }, { correct: true }, { correct: false }, { correct: true }, { correct: false }], memStorage());
  const sum = s.summary();
  assert.equal(sum.perTrack['TypeScript'].total, 3);
  assert.equal(sum.perTrack['APIs & Systems'].total, 2);
  assert.ok(Math.abs(sum.perTrack['TypeScript'].accuracy - 2 / 3) < 1e-9);
});

test('property: random play sequences never break the invariants', () => {
  // Deterministic PRNG so failures reproduce.
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let trial = 0; trial < 200; trial++) {
    const plan = Array.from({ length: 5 }, () => ({ hint: rand() < 0.4, correct: rand() < 0.6, confidence: 1 + Math.floor(rand() * 3) }));
    const s = runLearn(trial % 2 ? codePack : onsitePack, plan, memStorage());
    const sum = s.summary();
    assert.ok(sum.xp >= 0, 'XP never negative');
    assert.ok(sum.accuracy >= 0 && sum.accuracy <= 1, 'accuracy within [0,1]');
    const expectedUnaided = plan.filter(p => p.correct && !p.hint).length;
    assert.equal(sum.unaidedCorrect, expectedUnaided);
    assert.equal(sum.gateUnlocked, expectedUnaided / 5 >= GATE_THRESHOLD);
    for (const p of plan) {
      const rec = Object.values(s.records)[plan.indexOf(p)];
      if (p.hint && p.correct) assert.ok(rec.xp <= 25, 'assisted XP capped at half');
    }
  }
});
