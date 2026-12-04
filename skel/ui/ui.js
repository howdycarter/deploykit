// DeployKit shared UI — one accessible challenge renderer for every app on
// the skeleton. Apps supply a content pack, a skin, and small config; this
// file owns the flow. Accessibility contract: /.kiro/steering/accessibility.md
// (focus management on state change, polite live feedback with icon + text,
// real radio groups, adjustable timing, reduced motion).
import { Session, dueReviewIds, bossAttemptAllowed } from '../engine/engine.js';
import { validatePack } from '../engine/validate-pack.js';

const storage = {
  read: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  write: (k, v) => { try { v === '' ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

const CONFIDENCE = [
  { level: 1, label: 'Guessing' },
  { level: 2, label: 'Unsure' },
  { level: 3, label: 'Confident' },
];
const CONF_WORD = { 1: 'guessing', 2: 'unsure', 3: 'confident' };

export async function mountApp(root, config) {
  const pack = await fetch(config.packUrl).then(r => r.json());
  const errors = validatePack(pack);
  if (errors.length) {
    root.innerHTML = `<main class="dk-main"><h1>Content pack failed validation</h1><ul>${errors.map(e => `<li>${e}</li>`).join('')}</ul></main>`;
    return;
  }
  const app = {
    root, config, pack,
    session: null,
    timersEnabled: storage.read(`deploykit.${config.appId}.timers`) !== 'off',
    timerId: null, deadline: null, remainingMs: null, paused: false,
  };
  renderHome(app);
}

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function focusHeading(container) {
  const h = container.querySelector('[data-focus]');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: false }); }
}
function stopTimer(app) {
  if (app.timerId) { clearInterval(app.timerId); app.timerId = null; }
  app.deadline = null; app.remainingMs = null; app.paused = false;
}

// ---------------------------------------------------------------- home ----
function renderHome(app) {
  stopTimer(app);
  document.title = `${app.config.title} — DeployKit`;
  const progress = Session.loadProgress(storage, app.config.appId);
  const due = dueReviewIds(storage, app.config.appId);
  const gate = progress.gate;
  const bossLock = bossAttemptAllowed(storage, app.config.appId);
  // An in-progress run survives a refresh: offer to resume it where it left
  // off (position, answers, and assisted flags are all in the saved session).
  const saved = Session.restore(app.pack, { mode: 'learn', storage, timersEnabled: app.timersEnabled });
  const resumable = saved && !saved._advancedPastEnd && saved.state !== 'briefing'
    ? saved : null;
  const savedBoss = Session.restore(app.pack, { mode: 'boss', storage, timersEnabled: app.timersEnabled });
  const resumableBoss = savedBoss && !savedBoss._advancedPastEnd && savedBoss.state !== 'briefing'
    ? savedBoss : null;
  const savedReview = Session.restore(app.pack, { mode: 'review', storage, timersEnabled: app.timersEnabled });
  const resumableReview = savedReview && !savedReview._advancedPastEnd && savedReview.state !== 'briefing'
    ? savedReview : null;
  const bossBtn = gate?.bossCleared
    ? `<p class="dk-status dk-status-good">Boss cleared. This track is complete — run it again any time.</p>`
    : gate?.unlocked
      ? (bossLock.allowed
        ? `<button class="dk-btn dk-btn-boss" data-act="boss">Face the boss — unaided, hints locked</button>`
        : `<p class="dk-status">Boss locked until you finish one spaced-review cycle. ${esc(bossLock.reason || '')}</p>`)
      : `<p class="dk-status">Boss gate: answer at least 4 of 5 core challenges correctly <strong>without hints</strong> to unlock the boss.</p>`;
  app.root.innerHTML = '';
  const main = el(`<main class="dk-main" id="main">
    <p class="dk-eyebrow">${esc(app.config.eyebrow)}</p>
    <h1 data-focus>${esc(app.config.title)}</h1>
    <p class="dk-lede">${esc(app.config.lede)}</p>
    <div class="dk-card">
      <h2>The run</h2>
      <p>Five core challenges. A hint marks that challenge <strong>Assisted</strong> — it still
      teaches, it still scores half XP, but it never counts toward the boss gate.
      Four of five unaided correct answers unlock the boss.</p>
      <button class="dk-btn dk-btn-primary" data-act="learn">${gate ? 'Start a fresh run' : 'Start the run'}</button>
      ${resumable ? `<button class="dk-btn" data-act="resume">Resume your run — challenge ${resumable.index + 1} of ${resumable.items.length}</button>` : ''}
      ${resumableBoss ? `<button class="dk-btn" data-act="resume-boss">Resume the boss round</button>` : ''}
      ${resumableReview ? `<button class="dk-btn" data-act="resume-review">Resume your review — item ${resumableReview.index + 1} of ${resumableReview.items.length}</button>` : ''}
      ${bossBtn}
      ${due.length ? `<button class="dk-btn" data-act="review">Review due: ${due.length} item${due.length > 1 ? 's' : ''}</button>` : ''}
    </div>
    ${app.config.about ? `<div class="dk-card"><h2>About this app</h2><p>${esc(app.config.about)}</p></div>` : ''}
    <div class="dk-card">
      <h2>Settings</h2>
      <label class="dk-check"><input type="checkbox" data-set="timers" ${app.timersEnabled ? 'checked' : ''}>
      Challenge timers (you can also pause or turn them off mid-challenge — timing is pressure, never a gate)</label>
    </div>
    <p class="dk-foot">Progress is saved on this device only. <a href="../">Back to DeployKit</a></p>
  </main>`);
  app.root.append(main);
  main.querySelector('[data-set="timers"]').addEventListener('change', (e) => {
    app.timersEnabled = e.target.checked;
    storage.write(`deploykit.${app.config.appId}.timers`, app.timersEnabled ? 'on' : 'off');
  });
  main.querySelector('[data-act="learn"]').addEventListener('click', () => startSession(app, 'learn'));
  const resumeBtn = main.querySelector('[data-act="resume"]');
  if (resumeBtn) resumeBtn.addEventListener('click', () => {
    app.session = resumable;
    if (resumable.state === 'feedback') renderFeedback(app); else renderChallenge(app);
  });
  const resumeBossBtn = main.querySelector('[data-act="resume-boss"]');
  if (resumeBossBtn) resumeBossBtn.addEventListener('click', () => {
    app.session = resumableBoss;
    if (resumableBoss.state === 'feedback') renderFeedback(app); else renderChallenge(app);
  });
  const resumeReviewBtn = main.querySelector('[data-act="resume-review"]');
  if (resumeReviewBtn) resumeReviewBtn.addEventListener('click', () => {
    app.session = resumableReview;
    if (resumableReview.state === 'feedback') renderFeedback(app); else renderChallenge(app);
  });
  const bb = main.querySelector('[data-act="boss"]');
  if (bb) bb.addEventListener('click', () => startSession(app, 'boss'));
  const rb = main.querySelector('[data-act="review"]');
  if (rb) rb.addEventListener('click', () => startSession(app, 'review'));
  focusHeading(main);
}

function startSession(app, mode) {
  // The boss lock (Requirement 4.3) is enforced at the door, not just shown:
  // a failed boss cannot be retried from any screen until a review cycle
  // has been completed.
  if (mode === 'boss' && !bossAttemptAllowed(storage, app.config.appId).allowed) {
    renderHome(app);
    return;
  }
  if (mode === 'review' && dueReviewIds(storage, app.config.appId).length === 0) {
    renderHome(app);
    return;
  }
  Session.clearSession(storage, app.config.appId, mode);
  const opts = { mode, storage, timersEnabled: app.timersEnabled };
  if (mode === 'review') opts.itemIds = dueReviewIds(storage, app.config.appId);
  app.session = new Session(app.pack, opts);
  app.session.start();
  renderChallenge(app);
}

// ----------------------------------------------------------- challenge ----
function renderChallenge(app) {
  stopTimer(app);
  const s = app.session;
  const item = s.currentItem;
  const rec = s.currentRecord;
  const total = s.items.length;
  const pos = s.index + 1;
  const isBoss = s.mode === 'boss';
  document.title = `${app.config.title} — ${isBoss ? 'Boss' : `Challenge ${pos} of ${total}`} — DeployKit`;
  const budget = s.timeBudgetMs(item);
  app.root.innerHTML = '';
  const main = el(`<main class="dk-main" id="main">
    <div class="dk-progress" aria-hidden="true"><div class="dk-progress-bar" style="width:${(s.index / total) * 100}%"></div></div>
    <p class="dk-eyebrow">${isBoss ? 'Boss — unaided, hints locked' : s.mode === 'review' ? 'Spaced review' : `Challenge ${pos} of ${total}`} · ${esc(item.track)} · Mastery so far: ${s.summary().unaidedCorrect}/${total} unaided</p>
    <h1 data-focus>${isBoss ? 'The boss' : `Challenge ${pos}`}</h1>
    ${item.constraint ? `<div class="dk-constraint"><h2>On the table</h2><p>${esc(item.constraint)}</p></div>` : ''}
    <p class="dk-prompt">${esc(item.prompt)}</p>
    ${item.code ? `<pre class="dk-code" tabindex="0" aria-label="Code excerpt"><code>${esc(item.code)}</code></pre>` : ''}
    <form class="dk-form">
      <fieldset class="dk-fieldset">
        <legend>Your answer</legend>
        ${rec.order.map(cid => {
          const c = item.choices.find(x => x.id === cid);
          return `<label class="dk-choice"><input type="radio" name="choice" value="${c.id}">
            <span>${esc(c.text)}</span></label>`;
        }).join('')}
      </fieldset>
      <fieldset class="dk-fieldset">
        <legend>Before you answer: how sure are you?</legend>
        <div class="dk-conf">
        ${CONFIDENCE.map(c => `<label class="dk-choice dk-choice-sm"><input type="radio" name="confidence" value="${c.level}">
          <span>${c.label}</span></label>`).join('')}
        </div>
      </fieldset>
      <div class="dk-actions">
        <button type="submit" class="dk-btn dk-btn-primary">Submit answer</button>
        ${isBoss ? '' : `<button type="button" class="dk-btn" data-act="hint">Use a hint <span class="dk-note">(marks this challenge Assisted)</span></button>`}
      </div>
      <div class="dk-hint" data-hint hidden></div>
      ${budget ? `<div class="dk-timer" data-timer>
          <span data-timer-text role="timer"></span>
          <button type="button" class="dk-btn dk-btn-sm" data-act="pause">Pause timer</button>
          <button type="button" class="dk-btn dk-btn-sm" data-act="extend">Add 30 seconds</button>
          <button type="button" class="dk-btn dk-btn-sm" data-act="timeroff">Turn timer off</button>
        </div>` : ''}
      <p class="dk-live" aria-live="polite" data-live></p>
    </form>
  </main>`);
  app.root.append(main);
  focusHeading(main);

  const form = main.querySelector('.dk-form');
  form.addEventListener('change', (e) => {
    if (e.target.name === 'confidence') s.setConfidence(Number(e.target.value));
  });
  const hintBox = main.querySelector('[data-hint]');
  const hintBtn = main.querySelector('[data-act="hint"]');
  if (hintBtn) hintBtn.addEventListener('click', () => {
    const hint = s.useHint();
    if (hint != null) {
      hintBox.hidden = false;
      hintBox.innerHTML = `<strong>Hint — this challenge is now Assisted.</strong><br>${esc(hint)}`;
      hintBtn.disabled = true;
      main.querySelector('[data-live]').textContent = 'Hint shown. This challenge is marked Assisted.';
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    // Deadline is enforced at submit, not only on the 250 ms timer tick:
    // an answer that arrives after expiry is a timeout, never a score.
    if (app.expireIfNeeded && app.expireIfNeeded()) return;
    const picked = form.querySelector('input[name="choice"]:checked');
    const live = main.querySelector('[data-live]');
    if (!picked) { live.textContent = 'Pick an answer first.'; return; }
    if (s.submit(picked.value)) renderFeedback(app);
  });
  if (budget) startTimer(app, main, budget);
}

function startTimer(app, main, budgetMs) {
  app.remainingMs = budgetMs;
  app.deadline = Date.now() + budgetMs;
  app.paused = false;
  const text = main.querySelector('[data-timer-text]');
  const live = main.querySelector('[data-live]');
  const tick = () => {
    const left = Math.max(0, app.deadline - Date.now());
    const secs = Math.ceil(left / 1000);
    text.textContent = `Time left: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    if (left <= 0) {
      stopTimer(app);
      if (app.session.timeout()) { live.textContent = 'Time expired — recorded as unanswered, not wrong.'; renderFeedback(app); }
    }
  };
  tick();
  app.timerId = setInterval(tick, 250);
  // Expiry wins over every timer control: once the deadline has passed,
  // the attempt is a timeout, and no control may push the deadline back
  // into the future to let a late answer score.
  const expireIfNeeded = () => {
    if (app.deadline && !app.paused && Date.now() >= app.deadline) {
      stopTimer(app);
      if (app.session.timeout()) { live.textContent = 'Time expired — recorded as unanswered, not wrong.'; renderFeedback(app); }
      return true;
    }
    return false;
  };
  app.expireIfNeeded = expireIfNeeded;
  main.querySelector('[data-act="pause"]').addEventListener('click', (e) => {
    if (expireIfNeeded()) return;
    if (!app.paused) {
      app.remainingMs = Math.max(0, app.deadline - Date.now());
      clearInterval(app.timerId); app.timerId = null; app.paused = true;
      e.target.textContent = 'Resume timer';
      text.textContent = 'Timer paused.';
    } else {
      app.deadline = Date.now() + app.remainingMs; app.paused = false;
      e.target.textContent = 'Pause timer';
      app.timerId = setInterval(tick, 250);
      tick();
    }
  });
  main.querySelector('[data-act="extend"]').addEventListener('click', () => {
    if (expireIfNeeded()) return;
    // Timing is adjustable (WCAG 2.2.1): extend by 30s, paused or running.
    if (app.paused) { app.remainingMs = (app.remainingMs || 0) + 30000; text.textContent = 'Timer paused — 30 seconds added.'; }
    else { app.deadline += 30000; tick(); }
  });
  main.querySelector('[data-act="timeroff"]').addEventListener('click', () => {
    stopTimer(app);
    app.session.timersEnabled = false;
    main.querySelector('[data-timer]').remove();
    live.textContent = 'Timer off for this run.';
  });
}

// ------------------------------------------------------------ feedback ----
function renderFeedback(app) {
  stopTimer(app);
  const s = app.session;
  const item = s.currentItem;
  const rec = s.currentRecord;
  const correct = rec.status === 'correct';
  const unanswered = rec.status === 'unanswered';
  const icon = correct ? '✓' : unanswered ? '◷' : '✗';
  const headline = correct
    ? (rec.assisted ? 'Correct — Assisted' : 'Correct — Independent')
    : unanswered ? 'Time expired — recorded as unanswered' : 'Not quite';
  const chosen = item.choices.find(c => c.id === rec.selectedId);
  const consequence = item.consequences && rec.selectedId ? item.consequences[rec.selectedId] : null;
  const last = s.index >= s.items.length - 1;
  app.root.innerHTML = '';
  const main = el(`<main class="dk-main" id="main">
    <p class="dk-eyebrow">${esc(item.track)} · ${rec.assisted ? 'Assisted' : 'Independent'} · +${rec.xp} XP</p>
    <h1 data-focus><span aria-hidden="true">${icon}</span> ${headline}</h1>
    <div class="dk-live" aria-live="polite">${headline}. ${correct ? 'Good call.' : 'The explanation below shows the read.'}</div>
    ${rec.selectedId ? `<p class="dk-youranswer">Your answer: <strong>${esc(chosen?.text || '')}</strong></p>` : ''}
    ${!correct ? `<p class="dk-rightanswer">The answer: <strong>${esc(item.choices.find(c => c.id === item.answerId).text)}</strong></p>` : ''}
    ${item.decisiveLine ? `<div class="dk-card"><h2>The decisive detail</h2><p>${esc(item.decisiveLine)}</p></div>` : ''}
    ${consequence ? `<div class="dk-card"><h2>What happens next</h2><p>${esc(consequence)}</p></div>` : ''}
    <div class="dk-card"><h2>Why</h2><p>${esc(item.explanation)}</p></div>
    ${rec.confidence ? `<p class="dk-calib">You rated yourself <strong>${CONF_WORD[rec.confidence]}</strong> before answering — ${correct ? 'and you were right.' : 'and the answer went the other way. That gap is the calibration data.'}</p>` : ''}
    <button class="dk-btn dk-btn-primary" data-act="next">${last ? 'See the debrief' : 'Next challenge'}</button>
  </main>`);
  app.root.append(main);
  focusHeading(main);
  main.querySelector('[data-act="next"]').addEventListener('click', () => {
    s.advance();
    if (s._advancedPastEnd) renderDebrief(app); else renderChallenge(app);
  });
}

// ------------------------------------------------------------- debrief ----
function renderDebrief(app) {
  stopTimer(app);
  const s = app.session;
  const sum = s.summary();
  const progress = Session.loadProgress(storage, app.config.appId);
  document.title = `${app.config.title} — Debrief — DeployKit`;
  const bossLock = bossAttemptAllowed(storage, app.config.appId);
  let gateHtml = '';
  if (s.mode === 'learn') {
    gateHtml = sum.gateUnlocked
      ? (bossLock.allowed
        ? `<p class="dk-status dk-status-good"><strong>Boss unlocked:</strong> ${sum.unaidedCorrect} of ${sum.total} unaided — that clears the 80% gate.</p>
           <button class="dk-btn dk-btn-boss" data-act="boss">Face the boss</button>`
        : `<p class="dk-status dk-status-good"><strong>Boss gate cleared</strong> (${sum.unaidedCorrect} of ${sum.total} unaided), but a failed boss attempt is waiting on one spaced-review cycle before the next attempt.</p>`)
      : `<p class="dk-status"><strong>Boss still locked:</strong> ${sum.unaidedCorrect} of ${sum.total} unaided. You need ${Math.ceil(0.8 * sum.total)} — missed and assisted items are in your review queue for tomorrow.</p>`;
  } else if (s.mode === 'boss') {
    gateHtml = sum.bossCleared
      ? `<p class="dk-status dk-status-good"><strong>Boss cleared, unaided.</strong> This track is complete — that is the mastery proof the gate exists for.</p>`
      : `<p class="dk-status"><strong>The boss holds.</strong> One spaced-review cycle is required before the next attempt — that is the rule, not a punishment.</p>`;
  } else {
    gateHtml = `<p class="dk-status">Review complete. Items you cleared unaided move to a 3-day interval, then retire; misses come back tomorrow.</p>`;
  }
  const reviewDue = Object.entries(progress.review || {}).map(([id, v]) => {
    const it = app.pack.items.find(i => i.id === id);
    return `<li>${esc(it ? it.track + ' — ' + (it.prompt.slice(0, 60)) + '…' : id)} · due ${new Date(v.dueAt).toLocaleDateString()}</li>`;
  }).join('');
  const calib = sum.avgConfidence
    ? `<p>Calibration: your average self-rating was <strong>${sum.avgConfidence.toFixed(1)} of 3</strong> against <strong>${Math.round(sum.accuracy * 100)}%</strong> accuracy. ${sum.avgConfidence / 3 > sum.accuracy + 0.15 ? 'You are running hot — confidence ahead of results.' : sum.avgConfidence / 3 < sum.accuracy - 0.15 ? 'You are running cold — you know more than you credit yourself for.' : 'Confidence and results are tracking together.'}</p>`
    : '';
  app.root.innerHTML = '';
  const main = el(`<main class="dk-main" id="main">
    <p class="dk-eyebrow">Debrief</p>
    <h1 data-focus>${s.mode === 'boss' ? 'Boss debrief' : s.mode === 'review' ? 'Review debrief' : 'Run debrief'}</h1>
    <div class="dk-scoreboard">
      <div><span class="dk-num">${sum.correct}/${sum.total}</span><span>correct</span></div>
      <div><span class="dk-num">${sum.unaidedCorrect}</span><span>unaided</span></div>
      <div><span class="dk-num">${sum.xp}</span><span>XP</span></div>
    </div>
    ${gateHtml}
    ${calib}
    <div class="dk-card"><h2>By track</h2><ul>
      ${Object.entries(sum.perTrack).map(([track, t]) => `<li>${esc(track)}: ${t.correct}/${t.total} correct (${Math.round(t.accuracy * 100)}%)</li>`).join('')}
    </ul></div>
    ${s.mode !== 'review' ? `<form class="dk-card" data-selfrating>
      <h2>Before you go: rate the run</h2>
      <p>Overall, how confident were you across this run? The engine pairs this with your actual accuracy — that pairing is the calibration record.</p>
      <div class="dk-conf" role="radiogroup" aria-label="Overall confidence for this run">
      ${CONFIDENCE.map(c => `<label class="dk-choice dk-choice-sm"><input type="radio" name="selfrating" value="${c.level}"><span>${c.label}</span></label>`).join('')}
      </div>
      <button class="dk-btn" type="submit">Save my rating</button>
      <p class="dk-live" aria-live="polite" data-sr-live></p>
    </form>` : ''}
    ${reviewDue ? `<div class="dk-card"><h2>Spaced review queue</h2><ul>${reviewDue}</ul></div>` : ''}
    <div class="dk-actions">
      <button class="dk-btn dk-btn-primary" data-act="home">Back to the start</button>
      <button class="dk-btn" data-act="again">Run it again</button>
    </div>
  </main>`);
  app.root.append(main);
  focusHeading(main);
  main.querySelector('[data-act="home"]').addEventListener('click', () => renderHome(app));
  // "Run it again" always means a fresh learn run — restarting a review
  // with nothing due is not a state the engine accepts.
  main.querySelector('[data-act="again"]').addEventListener('click', () => startSession(app, 'learn'));
  const srForm = main.querySelector('[data-selfrating]');
  if (srForm) srForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const picked = srForm.querySelector('input[name="selfrating"]:checked');
    const live = srForm.querySelector('[data-sr-live]');
    if (!picked) { live.textContent = 'Pick a rating first.'; return; }
    const p = Session.loadProgress(storage, app.config.appId);
    p.calibration = { rating: Number(picked.value), accuracy: sum.accuracy, mode: s.mode, at: Date.now() };
    storage.write(`deploykit.${app.config.appId}.progress`, JSON.stringify(p));
    live.textContent = `Saved: you rated the run ${CONF_WORD[picked.value]} against ${Math.round(sum.accuracy * 100)}% accuracy.`;
  });
  const bb = main.querySelector('[data-act="boss"]');
  if (bb) bb.addEventListener('click', () => startSession(app, 'boss'));
}
