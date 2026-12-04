// DeployKit skeleton engine — the shared bones both apps are built on.
// Spec: /.kiro/specs/skeleton-engine/ (requirements.md / design.md / tasks.md)
//
// Pure logic + persistence. No DOM. The UI layer renders engine state and
// sends events; the engine owns every rule: state machine, scoring, the
// unaided boss gate, spaced review, and calibration.
//
// State machine (Requirement 1): briefing -> active -> answered -> feedback
// -> scored, driven only by the events start / submit / reveal-feedback /
// advance / timeout / abandon. Invalid transitions are ignored and logged.

export const XP_BY_TYPE = { quiz: 10, predict: 15, parsons: 20, order: 20, make: 30, boss: 50, completion: 10 };
export const DEFAULT_TIME_BY_TYPE = { quiz: 90, predict: 120, parsons: 240, order: 180, make: 300, boss: 300, completion: 120 };
export const GATE_THRESHOLD = 0.8; // Requirement 4: >=80% unaided clears the gate
export const DAY_MS = 24 * 60 * 60 * 1000;

const STATES = ['briefing', 'active', 'answered', 'feedback', 'scored'];
const TRANSITIONS = {
  briefing: { start: 'active' },
  active: { submit: 'answered', timeout: 'answered', abandon: 'scored' },
  answered: { 'reveal-feedback': 'feedback' },
  feedback: { advance: 'scored' },
  scored: {},
};

function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Session {
  /**
   * @param {object} pack validated content pack (see skel/pack-schema.json)
   * @param {object} opts { mode: 'learn'|'boss'|'review', storage, now, rand,
   *                        itemIds (review mode), timersEnabled }
   * storage: { read(key), write(key, value) } — synchronous key/value store.
   */
  constructor(pack, opts = {}) {
    this.pack = pack;
    this.mode = opts.mode || 'learn';
    this.storage = opts.storage || null;
    this.now = opts.now || (() => Date.now());
    this.rand = opts.rand || Math.random;
    this.timersEnabled = opts.timersEnabled !== false;
    this.log = [];

    const all = pack.items;
    if (this.mode === 'boss') {
      this.items = all.filter(i => i.role === 'boss');
    } else if (this.mode === 'review') {
      const wanted = new Set(opts.itemIds || []);
      this.items = all.filter(i => wanted.has(i.id));
    } else {
      this.items = all.filter(i => i.role === 'core');
    }
    if (this.items.length === 0) throw new Error(`no items for mode ${this.mode}`);

    this.state = 'briefing';
    this.index = 0;
    this.records = {}; // itemId -> record
    for (const item of this.items) {
      this.records[item.id] = {
        itemId: item.id,
        order: shuffle(item.choices.map(c => c.id), this.rand),
        selectedId: null,
        confidence: 0, // 0 unset, 1 Guessing, 2 Unsure, 3 Confident
        assisted: false,
        status: 'pending', // pending | correct | wrong | unanswered
        xp: 0,
        startedAt: null,
        elapsedMs: 0,
      };
    }
    this.startedAt = null;
    this.finishedAt = null;
  }

  get currentItem() { return this.items[this.index] || null; }
  get currentRecord() { const it = this.currentItem; return it ? this.records[it.id] : null; }
  get isDone() { return this.state === 'scored' && this.index >= this.items.length - 1 && this._advancedPastEnd; }

  _transition(event) {
    const next = (TRANSITIONS[this.state] || {})[event];
    if (!next) {
      this.log.push({ event, from: this.state, ignored: true, at: this.now() });
      return false;
    }
    this.state = next;
    this.log.push({ event, from: null, to: next, at: this.now() });
    return true;
  }

  start() {
    if (!this._transition('start')) return false;
    this.startedAt = this.now();
    this.currentRecord.startedAt = this.now();
    this._save();
    return true;
  }

  setConfidence(level) {
    if (this.state !== 'active') return false;
    if (![1, 2, 3].includes(level)) return false;
    this.currentRecord.confidence = level;
    this._save();
    return true;
  }

  useHint() {
    if (this.state !== 'active') return null;
    if (this.mode === 'boss') { // Requirement 4.2: hints locked in boss mode
      this.log.push({ event: 'hint-denied-boss-mode', at: this.now() });
      return null;
    }
    const rec = this.currentRecord;
    rec.assisted = true; // sticky: survives refresh because it is persisted
    this._save();
    return this.currentItem.hint;
  }

  submit(choiceId) {
    if (this.state !== 'active') return false;
    const item = this.currentItem;
    if (!item.choices.some(c => c.id === choiceId)) return false;
    const rec = this.currentRecord;
    if (rec.status !== 'pending') return false; // first answer only; repeats cannot add credit
    rec.selectedId = choiceId;
    rec.elapsedMs = this.now() - (rec.startedAt ?? this.now());
    rec.status = choiceId === item.answerId ? 'correct' : 'wrong';
    rec.xp = this._xpFor(item, rec);
    this._transition('submit');
    this._transition('reveal-feedback');
    if (this.mode === 'boss') this._recordBossOutcome();
    this._save();
    return true;
  }

  // The boss outcome is recorded the moment the boss answer lands — not at
  // debrief time — so a refresh from the feedback screen cannot reopen a
  // retry the rules have closed (Requirement 4.3).
  _recordBossOutcome() {
    const progress = this._loadProgress();
    const recs = this.items.map(i => this.records[i.id]);
    const cleared = recs.length > 0 && recs.every(r => r.status === 'correct' && !r.assisted);
    if (cleared) {
      progress.gate = { ...(progress.gate || {}), bossCleared: true, updatedAt: this.now() };
      delete progress.bossLock;
    } else if (recs.some(r => r.status !== 'pending')) {
      progress.bossLock = { failedAt: this.now(), reviewCyclesCompletedAtLock: progress.reviewCyclesCompleted || 0 };
      // Guarantee the required review cycle is always completable TODAY:
      // an item queued for tomorrow does not unblock a retry, so if
      // nothing is due right now, the boss item itself enters the queue
      // due now (Requirement 4.3 + Requirement 5.1).
      const nowMs = this.now();
      const hasDueNow = Object.values(progress.review || {}).some(r => r.dueAt <= nowMs);
      if (!hasDueNow) {
        for (const item of this.items) progress.review[item.id] = { dueAt: nowMs, stage: 0 };
      }
    }
    this._saveProgress(progress);
  }

  timeout() {
    if (this.state !== 'active' || !this.timersEnabled) return false;
    const rec = this.currentRecord;
    if (rec.status !== 'pending') return false;
    rec.status = 'unanswered'; // Requirement 2.4: expired = unanswered, never wrong
    rec.xp = 0;
    rec.elapsedMs = this.now() - (rec.startedAt ?? this.now());
    this._transition('timeout');
    this._transition('reveal-feedback');
    if (this.mode === 'boss') this._recordBossOutcome();
    this._save();
    return true;
  }

  advance() {
    if (this.state !== 'feedback') return false;
    this._transition('advance');
    if (this.index >= this.items.length - 1) {
      this._advancedPastEnd = true;
      this.finishedAt = this.now();
      this._onFinish();
    } else {
      this.index += 1;
      this.state = 'active';
      this.currentRecord.startedAt = this.now();
    }
    this._save();
    return true;
  }

  abandon() {
    if (this.state === 'active') { this._transition('abandon'); this._advancedPastEnd = true; this.finishedAt = this.now(); this._save(); }
  }

  _xpFor(item, rec) {
    if (rec.status !== 'correct') return 0;
    const base = XP_BY_TYPE[item.type] ?? 10;
    return rec.assisted ? Math.floor(base / 2) : base; // Requirement 3.3
  }

  _onFinish() {
    if (this.mode === 'learn') {
      const progress = this._loadProgress();
      for (const item of this.items) {
        const rec = this.records[item.id];
        if (rec.status !== 'correct' || rec.assisted) {
          progress.review[item.id] = { dueAt: this.now() + DAY_MS, stage: 0 };
        }
      }
      const s = this.summary();
      progress.gate = {
        unaided: s.unaidedCorrect, total: s.total, unlocked: s.gateUnlocked,
        bossCleared: progress.gate?.bossCleared || false,
        updatedAt: this.now(),
      };
      this._saveProgress(progress);
    }
    if (this.mode === 'boss') {
      this._recordBossOutcome(); // idempotent; already recorded at submit/timeout
    }
    if (this.mode === 'review') {
      const progress = this._loadProgress();
      progress.reviewCyclesCompleted = (progress.reviewCyclesCompleted || 0) + 1;
      for (const item of this.items) {
        const rec = this.records[item.id];
        const entry = progress.review[item.id];
        if (!entry) continue;
        if (rec.status === 'correct' && !rec.assisted) {
          if (entry.stage >= 1) delete progress.review[item.id]; // retired after second unaided success
          else progress.review[item.id] = { dueAt: this.now() + 3 * DAY_MS, stage: 1 };
        } else {
          progress.review[item.id] = { dueAt: this.now() + DAY_MS, stage: 0 }; // miss restarts the 1-day interval
        }
      }
      this._saveProgress(progress);
    }
  }

  summary() {
    const recs = this.items.map(i => this.records[i.id]);
    const answered = recs.filter(r => r.status !== 'pending');
    const correct = recs.filter(r => r.status === 'correct').length;
    const unaidedCorrect = recs.filter(r => r.status === 'correct' && !r.assisted).length;
    const xp = recs.reduce((sum, r) => sum + Math.max(0, r.xp), 0);
    const conf = answered.filter(r => r.confidence > 0);
    const avgConfidence = conf.length ? conf.reduce((s, r) => s + r.confidence, 0) / conf.length : 0;
    const accuracy = this.items.length ? correct / this.items.length : 0;
    const out = {
      total: this.items.length,
      answered: answered.length,
      correct,
      unaidedCorrect,
      assistedCount: recs.filter(r => r.assisted).length,
      xp,
      accuracy: Math.min(1, Math.max(0, accuracy)),
      avgConfidence, // 1..3 scale; compare with accuracy in the debrief (Requirement 5.2)
    };
    if (this.mode === 'learn') out.gateUnlocked = this.items.length > 0 && (unaidedCorrect / this.items.length) >= GATE_THRESHOLD;
    if (this.mode === 'boss') out.bossCleared = correct === this.items.length && recs.every(r => !r.assisted);
    // Per-track accuracy (Requirement 3.4), reported alongside the run gate.
    // Per the design: track accuracy = unaided correct / unaided attempted.
    out.perTrack = {};
    for (const item of this.items) {
      const r = this.records[item.id];
      const t = out.perTrack[item.track] || (out.perTrack[item.track] = { correct: 0, total: 0, unaidedCorrect: 0, unaidedAttempted: 0, accuracy: 0 });
      t.total += 1;
      if (r.status === 'correct') t.correct += 1;
      if (!r.assisted && r.status !== 'pending') {
        t.unaidedAttempted += 1;
        if (r.status === 'correct') t.unaidedCorrect += 1;
      }
      t.accuracy = t.unaidedAttempted ? Math.min(1, Math.max(0, t.unaidedCorrect / t.unaidedAttempted)) : 0;
    }
    return out;
  }

  timeBudgetMs(item) {
    if (!this.timersEnabled) return null;
    const secs = item.timeSeconds ?? DEFAULT_TIME_BY_TYPE[item.type] ?? 90;
    return secs * 1000;
  }

  // ---- persistence -------------------------------------------------------
  _key() { return `deploykit.${this.pack.appId}.session.${this.mode}`; }
  _progressKey() { return `deploykit.${this.pack.appId}.progress`; }

  _save() {
    if (!this.storage) return;
    this.storage.write(this._key(), JSON.stringify({
      state: this.state, index: this.index, records: this.records,
      items: this.items.map(i => i.id),
      startedAt: this.startedAt, finishedAt: this.finishedAt,
      advancedPastEnd: !!this._advancedPastEnd,
    }));
  }
  _loadProgress() {
    if (!this.storage) return { review: {}, gate: null };
    try {
      return JSON.parse(this.storage.read(this._progressKey())) || { review: {}, gate: null };
    } catch { return { review: {}, gate: null }; }
  }
  _saveProgress(p) { if (this.storage) this.storage.write(this._progressKey(), JSON.stringify(p)); }

  static loadProgress(storage, appId) {
    try { return JSON.parse(storage.read(`deploykit.${appId}.progress`)) || { review: {}, gate: null }; }
    catch { return { review: {}, gate: null }; }
  }
  static clearSession(storage, appId, mode) { storage.write(`deploykit.${appId}.session.${mode}`, ''); }
  static restore(pack, opts = {}) {
    if (!opts.storage) return null;
    const raw = opts.storage.read(`deploykit.${pack.appId}.session.${opts.mode || 'learn'}`);
    if (!raw) return null;
    let data; try { data = JSON.parse(raw); } catch { return null; }
    // The saved session carries its own item list: a review session cannot
    // be constructed from the pack alone (its items are the due subset),
    // and every mode must resume in the order it was saved in, not a
    // fresh shuffle. Saves from older builds lack the item list; rebuild
    // it from the record keys rather than throwing — restore must never
    // take the app down with it.
    const ids = (Array.isArray(data.items) && data.items.length)
      ? data.items
      : Object.keys(data.records || {});
    let s;
    try {
      s = new Session(pack, { ...opts, itemIds: ids });
    } catch { return null; }
    s.items = ids.map(id => pack.items.find(i => i.id === id)).filter(Boolean);
    if (s.items.length === 0) return null;
    s.state = data.state; s.index = data.index; s.records = data.records;
    s.startedAt = data.startedAt; s.finishedAt = data.finishedAt;
    s._advancedPastEnd = !!data.advancedPastEnd;
    if (!STATES.includes(s.state) || !s.currentItem) return null;
    return s;
  }
}

export function dueReviewIds(storage, appId, now = Date.now()) {
  const p = Session.loadProgress(storage, appId);
  return Object.entries(p.review || {}).filter(([, v]) => v.dueAt <= now).map(([id]) => id);
}
export function bossAttemptAllowed(storage, appId) {
  const p = Session.loadProgress(storage, appId);
  if (!p.bossLock) return { allowed: true };
  const cycles = p.reviewCyclesCompleted || 0;
  if (cycles > (p.bossLock.reviewCyclesCompletedAtLock || 0)) return { allowed: true };
  return { allowed: false, reason: 'Complete one spaced-review cycle before the next boss attempt (Requirement 4.3).' };
}
