'use strict';

// ─────────────────────────────────────────
//  GAME STATE
// ─────────────────────────────────────────
const G = {
  screen: 'welcome',
  playerName: 'Player',
  difficulty: 'easy',
  score: 0,
  lives: 3,
  puzzleNum: 0,
  totalOps: 0,
  combo: 0,
  maxCombo: 0,
  currentPuzzle: null,
  stack: [],
  inputIdx: 0,
  output: [],
  paused: false,
  timerSec: 45,
  timerLeft: 45,
  raf: 0,
  lastTs: 0,
  qStartTime: 0,
};

// ─────────────────────────────────────────
//  AUDIO
// ─────────────────────────────────────────
let actx = null;
function getACtx() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, type, dur, vol = 0.22) {
  try {
    const ctx = getACtx();
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.connect(g); g.connect(ctx.destination);
    osc.frequency.value = freq; osc.type = type;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.start(); osc.stop(ctx.currentTime + dur);
  } catch (_) {}
}
const sfx = {
  push:     () => { tone(440,'sine',0.09,0.2); setTimeout(()=>tone(550,'sine',0.07,0.15),50); },
  pop:      () => { tone(660,'sine',0.1,0.25); setTimeout(()=>tone(880,'sine',0.07,0.2),55); },
  wrong:    () => { tone(180,'sawtooth',0.28,0.3); },
  success:  () => { [523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,'sine',0.18,0.28),i*80)); },
  gameover: () => { [440,370,310,260].forEach((f,i)=>setTimeout(()=>tone(f,'triangle',0.22,0.28),i*130)); },
  tick:     () => { tone(600,'sine',0.05,0.1); },
};

// ─────────────────────────────────────────
//  SCREEN MANAGEMENT
// ─────────────────────────────────────────
function showScreen(s) {
  document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
  document.getElementById(`screen-${s}`).classList.add('active');
  G.screen = s;
}

// ─────────────────────────────────────────
//  COLOURS
// ─────────────────────────────────────────
const COLORS = ['c0','c1','c2','c3','c4','c5','c6','c7','c8'];
const valueColorMap = {};
function colorForValue(val) {
  if (!valueColorMap[val]) {
    const used = Object.values(valueColorMap);
    const avail = COLORS.filter(c => !used.includes(c));
    valueColorMap[val] = avail.length ? avail[0] : COLORS[Math.abs(val) % COLORS.length];
  }
  return valueColorMap[val];
}

// ─────────────────────────────────────────
//  PUZZLE GENERATION
// ─────────────────────────────────────────
function rand(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }

function generatePuzzle() {
  const d = G.difficulty;
  const extra = Math.min(2, Math.floor(G.puzzleNum / 5));
  const count = d === 'easy' ? 3 + Math.min(1, extra) : d === 'medium' ? 4 + Math.min(1, extra) : 5 + Math.min(1, extra);

  const vals = [], used = new Set();
  for (let i = 0; i < count; i++) {
    let v;
    const max = d === 'easy' ? 9 : d === 'medium' ? 30 : 99;
    do { v = rand(1, max); } while (used.has(v));
    used.add(v); vals.push(v);
  }

  const simStack = [], simOutput = [], ops = [];
  let idx = 0;
  while (idx < count || simStack.length > 0) {
    const canPush = idx < count, canPop = simStack.length > 0;
    let doPush;
    if (canPush && canPop) doPush = simStack.length === 0 ? true : idx >= count ? false : Math.random() < 0.52;
    else doPush = canPush;

    if (doPush) { simStack.push(vals[idx]); ops.push({ type: 'push', val: vals[idx] }); idx++; }
    else { simOutput.push(simStack[simStack.length - 1]); simStack.pop(); ops.push({ type: 'pop' }); }
  }

  const isIdentical = simOutput.join(',') === [...vals].join(',');
  const isFullReverse = simOutput.join(',') === [...vals].reverse().join(',') && count <= 3;
  if ((isIdentical || isFullReverse) && Math.random() < 0.7) return generatePuzzle();

  return { input: vals, target: simOutput, solutionOps: ops, count };
}

// ─────────────────────────────────────────
//  RENDER
// ─────────────────────────────────────────
function renderTargetRow() {
  const row = document.getElementById('target-row');
  row.innerHTML = '';
  G.currentPuzzle.target.forEach((val, i) => {
    const tok = document.createElement('span');
    tok.className = `token target-tok ${colorForValue(val)}`;
    if (i < G.output.length) tok.classList.add('matched');
    else if (i > G.output.length) tok.classList.add('pending');
    tok.textContent = String(val);
    row.appendChild(tok);
  });
}

function renderOutputRow() {
  const row = document.getElementById('output-row');
  row.innerHTML = '';
  G.output.forEach(val => {
    const tok = document.createElement('span');
    tok.className = `token out-tok ${colorForValue(val)}`;
    tok.textContent = String(val);
    row.appendChild(tok);
  });
  const st = document.getElementById('out-status');
  const done = G.output.length, total = G.currentPuzzle.target.length;
  st.textContent = `${done}/${total}`;
  st.style.color = done === total ? 'var(--cyan)' : 'var(--text-muted)';
}

function renderInputQueue() {
  const queue = document.getElementById('input-queue');
  queue.innerHTML = '';
  G.currentPuzzle.input.forEach((val, i) => {
    const el = document.createElement('div');
    el.className = `input-item ${colorForValue(val)}`;
    if (i < G.inputIdx) el.classList.add('used');
    else if (i === G.inputIdx) el.classList.add('next');
    el.textContent = String(val);
    queue.appendChild(el);
  });
}

function renderStack() {
  const container = document.getElementById('stack-items');
  container.innerHTML = '';
  let emptyMsg = document.querySelector('.stack-empty-msg');
  if (G.stack.length === 0) {
    if (!emptyMsg) {
      emptyMsg = document.createElement('div');
      emptyMsg.className = 'stack-empty-msg';
      emptyMsg.textContent = '[ empty ]';
      document.querySelector('.stack-container').appendChild(emptyMsg);
    }
  } else if (emptyMsg) { emptyMsg.remove(); }

  G.stack.forEach((val, i) => {
    const tok = document.createElement('div');
    tok.className = `stack-token ${colorForValue(val)}`;
    if (i === G.stack.length - 1) tok.classList.add('top-item');
    tok.textContent = String(val);
    container.appendChild(tok);
  });
  document.getElementById('stack-size-label').textContent = `size: ${G.stack.length}`;
  updateButtons();
}

function updateButtons() {
  document.getElementById('btn-push').disabled = G.inputIdx >= G.currentPuzzle.input.length || G.paused;
  document.getElementById('btn-pop').disabled = G.stack.length === 0 || G.paused;
}

function updateHUD() {
  document.getElementById('hud-score').textContent = String(G.score);
  document.getElementById('hud-level').textContent = String(G.puzzleNum + 1);
  document.getElementById('hud-lives').textContent =
    '♥'.repeat(Math.max(0, G.lives)) + '♡'.repeat(Math.max(0, 3 - G.lives));
  const comboPill = document.getElementById('hud-combo-pill');
  if (G.combo >= 2) {
    comboPill.classList.add('visible');
    document.getElementById('hud-combo').textContent = `x${G.combo}`;
  } else { comboPill.classList.remove('visible'); }
}

// ─────────────────────────────────────────
//  OPERATIONS
// ─────────────────────────────────────────
function doPush() {
  if (G.paused || G.inputIdx >= G.currentPuzzle.input.length) return;
  const val = G.currentPuzzle.input[G.inputIdx];
  G.stack.push(val); G.inputIdx++; G.totalOps++;
  sfx.push();
  renderInputQueue(); renderStack();
  checkImpossible();
}

function doPop() {
  if (G.paused || G.stack.length === 0) return;
  const val = G.stack.pop();
  const expected = G.currentPuzzle.target[G.output.length];
  G.totalOps++;

  if (val !== expected) {
    G.output.push(val);
    renderStack(); renderOutputRow();
    const row = document.getElementById('output-row');
    if (row.lastChild) row.lastChild.classList.add('wrong');
    sfx.wrong(); flashScreen('red');
    showBadge('wrong-badge', `✗ Expected ${expected}, got ${val}`);
    G.combo = 0; updateHUD();
    loseLife(() => { if (G.lives > 0) resetPuzzle(); });
  } else {
    G.output.push(val);
    sfx.pop(); renderStack(); renderOutputRow(); renderTargetRow();
    if (G.output.length === G.currentPuzzle.target.length) puzzleComplete();
    else checkImpossible();
  }
}

function checkImpossible() {
  if (G.inputIdx >= G.currentPuzzle.input.length && G.stack.length === 0 && G.output.length < G.currentPuzzle.target.length) {
    sfx.wrong(); flashScreen('red');
    showBadge('wrong-badge', '✗ Stuck! No moves left');
    G.combo = 0; updateHUD();
    loseLife(() => { if (G.lives > 0) resetPuzzle(); });
  }
}

function puzzleComplete() {
  G.paused = true; G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
  const elapsed = (Date.now() - G.qStartTime) / 1000;
  const speedBonus = Math.max(0, Math.round((G.timerSec - elapsed) * 5));
  const comboMult = Math.min(G.combo, 6);
  const diff = G.difficulty === 'easy' ? 1 : G.difficulty === 'medium' ? 2 : 3;
  const pts = Math.round((150 + speedBonus) * diff * (1 + (comboMult - 1) * 0.25));
  G.score += pts;
  sfx.success(); flashScreen('green');
  showBadge('success-badge', `✓ +${pts}${G.combo >= 2 ? ` × ${G.combo} COMBO!` : ''}`);
  updateHUD(); G.puzzleNum++;
  setTimeout(() => { G.paused = false; loadPuzzle(); }, 1100);
}

function resetPuzzle() {
  G.stack = []; G.inputIdx = 0; G.output = [];
  renderInputQueue(); renderStack(); renderOutputRow(); renderTargetRow(); resetTimer();
}

// ─────────────────────────────────────────
//  LIVES
// ─────────────────────────────────────────
function loseLife(cb) {
  G.lives--;
  const gs = document.getElementById('screen-game');
  gs.classList.add('shake-anim');
  setTimeout(() => gs.classList.remove('shake-anim'), 520);
  updateHUD();
  if (G.lives <= 0) endGame();
  else setTimeout(cb, 800);
}

// ─────────────────────────────────────────
//  TIMER
// ─────────────────────────────────────────
function resetTimer() {
  G.timerLeft = G.timerSec; G.qStartTime = Date.now();
  const fill = document.getElementById('timer-fill');
  fill.style.width = '100%'; fill.classList.remove('warning');
}

function updateTimer(delta) {
  if (G.paused) return;
  G.timerLeft = Math.max(0, G.timerLeft - delta);
  const pct = G.timerLeft / G.timerSec;
  const fill = document.getElementById('timer-fill');
  fill.style.width = `${pct * 100}%`;
  if (pct < 0.3) fill.classList.add('warning');
  else fill.classList.remove('warning');
  const hint = document.getElementById('timer-hint');
  hint.textContent = Math.ceil(G.timerLeft) + 's';
  hint.style.color = pct < 0.3 ? 'var(--pink)' : 'var(--text-muted)';
  if (G.timerLeft <= 5 && Math.ceil(G.timerLeft) !== Math.ceil(G.timerLeft + delta)) sfx.tick();
  if (G.timerLeft <= 0) {
    sfx.wrong(); flashScreen('red');
    showBadge('wrong-badge', '⏱ TIME\'S UP!');
    G.combo = 0;
    loseLife(() => { if (G.lives > 0) resetPuzzle(); });
  }
}

// ─────────────────────────────────────────
//  GAME LOOP
// ─────────────────────────────────────────
function gameLoop(ts) {
  if (G.screen !== 'game') return;
  const delta = Math.min((ts - G.lastTs) / 1000, 0.12);
  G.lastTs = ts;
  updateTimer(delta);
  G.raf = requestAnimationFrame(gameLoop);
}

// ─────────────────────────────────────────
//  PUZZLE LOADING
// ─────────────────────────────────────────
function loadPuzzle() {
  Object.keys(valueColorMap).forEach(k => delete valueColorMap[k]);
  G.currentPuzzle = generatePuzzle();
  G.stack = []; G.inputIdx = 0; G.output = [];
  G.currentPuzzle.input.forEach((v, i) => { valueColorMap[v] = COLORS[i % COLORS.length]; });
  renderInputQueue(); renderStack(); renderOutputRow(); renderTargetRow();
  updateHUD(); resetTimer();
}

// ─────────────────────────────────────────
//  START / END
// ─────────────────────────────────────────
function startGame() {
  const nameInput = document.getElementById('player-name');
  G.playerName = nameInput.value.trim() || 'PLAYER_1';
  G.score = 0; G.lives = 3; G.puzzleNum = 0; G.totalOps = 0;
  G.combo = 0; G.maxCombo = 0; G.paused = false;
  G.timerSec = G.difficulty === 'hard' ? 30 : G.difficulty === 'medium' ? 38 : 48;
  cancelAnimationFrame(G.raf);
  showScreen('game');
  loadPuzzle();
  G.lastTs = performance.now();
  G.raf = requestAnimationFrame(gameLoop);
}

function endGame() {
  cancelAnimationFrame(G.raf); G.paused = true;
  sfx.gameover();
  const key = `ss_lb_${G.difficulty}`;
  let lb = JSON.parse(localStorage.getItem(key) || '[]');
  lb.push({ name: G.playerName, score: G.score, puzzles: G.puzzleNum, ops: G.totalOps, maxCombo: G.maxCombo, date: Date.now() });
  lb.sort((a, b) => b.score - a.score); lb = lb.slice(0, 10);
  localStorage.setItem(key, JSON.stringify(lb));
  const isNewBest = lb[0].score === G.score && lb.filter(e => e.score === G.score && e.date === lb[0].date).length === 1;
  document.getElementById('result-emoji').textContent = G.puzzleNum >= 5 ? '✦' : '✗';
  document.getElementById('result-title').textContent = G.puzzleNum >= 5 ? 'SURGE COMPLETE' : 'GAME OVER';
  document.getElementById('result-name').textContent = G.playerName;
  document.getElementById('result-score').textContent = String(G.score);
  document.getElementById('result-hs').textContent = isNewBest ? '★ NEW HIGH SCORE!' : '';
  document.getElementById('stat-puzzles').textContent = String(G.puzzleNum);
  document.getElementById('stat-ops').textContent = String(G.totalOps);
  document.getElementById('stat-maxcombo').textContent = String(G.maxCombo);
  setTimeout(() => showScreen('result'), 400);
}

// ─────────────────────────────────────────
//  LEADERBOARD
// ─────────────────────────────────────────
function renderLeaderboard(diff) {
  const lb = JSON.parse(localStorage.getItem(`ss_lb_${diff}`) || '[]');
  const list = document.getElementById('lb-list');
  list.innerHTML = '';
  if (lb.length === 0) {
    list.innerHTML = '<div class="lb-empty">NO SCORES YET<br/>BE THE FIRST TO SURGE</div>'; return;
  }
  lb.forEach((entry, idx) => {
    const rankClass = idx === 0 ? 'gold' : idx === 1 ? 'silver' : idx === 2 ? 'bronze' : '';
    const rankSymbol = idx === 0 ? '★' : idx === 1 ? '✦' : idx === 2 ? '◈' : `${idx + 1}`;
    const row = document.createElement('div');
    row.className = 'lb-row';
    row.innerHTML = `
      <span class="lb-rank ${rankClass}">${rankSymbol}</span>
      <span class="lb-name">${entry.name}</span>
      <div class="lb-meta">
        <span class="lb-pts">${entry.score}</span>
        <span class="lb-sub">${entry.puzzles} PUZZLES · ×${entry.maxCombo} COMBO</span>
      </div>`;
    list.appendChild(row);
  });
}

// ─────────────────────────────────────────
//  VISUAL HELPERS
// ─────────────────────────────────────────
function flashScreen(color) {
  let overlay = document.querySelector('.flash-overlay');
  if (!overlay) { overlay = document.createElement('div'); overlay.className = 'flash-overlay'; document.body.appendChild(overlay); }
  overlay.className = 'flash-overlay'; void overlay.offsetWidth;
  overlay.classList.add(color === 'green' ? 'flash-green' : 'flash-red');
}

function showBadge(cls, text) {
  const el = document.createElement('div');
  el.className = cls; el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

// ─────────────────────────────────────────
//  SYNTHWAVE STARS
// ─────────────────────────────────────────
function spawnBgParticles() {
  const container = document.getElementById('stars');
  for (let i = 0; i < 120; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    const size = Math.random() < 0.88 ? rand(1, 2) : rand(2, 4);
    const left  = Math.random() * 100;
    const top   = Math.random() * 55; // only upper half (sky)
    const dur   = 2 + Math.random() * 4;
    const delay = Math.random() * 5;
    // Occasional colored stars (neon pink / cyan)
    const colors = ['#fff','#fff','#fff','#fff','#fff','#ff006e','#00f5ff','#bf00ff'];
    const color  = colors[Math.floor(Math.random() * colors.length)];
    star.style.cssText = `
      width:${size}px; height:${size}px;
      left:${left}%; top:${top}%;
      background:${color};
      box-shadow: 0 0 ${size * 2}px ${color};
      animation-duration:${dur}s; animation-delay:-${delay}s;
    `;
    container.appendChild(star);
  }
}

// ─────────────────────────────────────────
//  EVENT LISTENERS
// ─────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  spawnBgParticles();

  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active'); G.difficulty = btn.dataset.diff;
    });
  });

  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('player-name').addEventListener('keydown', e => { if (e.key === 'Enter') startGame(); });
  document.getElementById('btn-push').addEventListener('click', doPush);
  document.getElementById('btn-pop').addEventListener('click', doPop);

  document.addEventListener('keydown', e => {
    if (G.screen !== 'game') return;
    if (e.key === 'ArrowUp'   || e.key === 'w' || e.key === 'W') doPush();
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') doPop();
  });

  document.getElementById('btn-leaderboard-main').addEventListener('click', () => {
    renderLeaderboard(G.difficulty);
    document.querySelectorAll('.tab-btn').forEach(t => t.classList.toggle('active', t.dataset.diff === G.difficulty));
    showScreen('leaderboard');
  });
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active'); renderLeaderboard(btn.dataset.diff);
    });
  });
  document.getElementById('btn-back').addEventListener('click', () => showScreen('welcome'));
  document.getElementById('btn-again').addEventListener('click', startGame);
  document.getElementById('btn-result-lb').addEventListener('click', () => {
    renderLeaderboard(G.difficulty);
    document.querySelectorAll('.tab-btn').forEach(t => t.classList.toggle('active', t.dataset.diff === G.difficulty));
    showScreen('leaderboard');
  });
});
