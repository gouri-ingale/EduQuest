// ─────────────────────────────────────────
//  GAME STATE
// ─────────────────────────────────────────
const G = {
  screen: 'welcome',
  playerName: 'Player',
  difficulty: 'easy',
  score: 0,
  lives: 3,
  level: 1,
  correctTotal: 0,
  attemptsTotal: 0,
  correctThisLevel: 0,
  combo: 0,
  currentQ: null,
  bubbles: [],
  nextId: 0,
  raf: 0,
  lastTs: 0,
  paused: false,
  qStartTime: 0,
  timerSec: 30,
  timerLeft: 30,
  hintShown: false,
  spawning: false,
};

const CORRECT_PER_LEVEL = 5;
const BUBBLE_COUNT = 5;

// ─────────────────────────────────────────
//  AUDIO  (Web Audio API — no MP3 files)
// ─────────────────────────────────────────
let actx = null;

function getACtx() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

function tone(freq, type, dur, vol = 0.25) {
  try {
    const ctx = getACtx();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.connect(g); g.connect(ctx.destination);
    osc.frequency.value = freq; osc.type = type;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.start(); osc.stop(ctx.currentTime + dur);
  } catch (_) {}
}

const sfx = {
  pop:      () => { tone(880,'sine',0.12,0.3); setTimeout(()=>tone(1100,'sine',0.08,0.2),55); },
  wrong:    () => { tone(220,'sawtooth',0.25,0.3); },
  escape:   () => { tone(320,'triangle',0.2,0.28); },
  levelup:  () => { [523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,'sine',0.18,0.28),i*90)); },
  gameover: () => { [440,370,310,260].forEach((f,i)=>setTimeout(()=>tone(f,'triangle',0.25,0.3),i*130)); },
  tick:     () => { tone(600,'sine',0.05,0.12); },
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
//  QUESTION GENERATION
// ─────────────────────────────────────────
function genQuestion() {
  const d = G.difficulty;
  let num1, num2, op, answer;
  const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  if (d === 'easy') {
    op = Math.random() < 0.5 ? '+' : '−';
    num1 = rand(1, 10); num2 = rand(1, 10);
    if (op === '−' && num2 > num1) [num1, num2] = [num2, num1];
    answer = op === '+' ? num1 + num2 : num1 - num2;

  } else if (d === 'medium') {
    const ops = ['+', '−', '×'];
    op = ops[rand(0, Math.min(2, G.level))];
    if (op === '×') {
      num1 = rand(2, 9); num2 = rand(2, 9); answer = num1 * num2;
    } else {
      num1 = rand(5, 30); num2 = rand(1, 20);
      if (op === '−' && num2 > num1) [num1, num2] = [num2, num1];
      answer = op === '+' ? num1 + num2 : num1 - num2;
    }

  } else {
    const ops = ['+', '−', '×', '÷'];
    op = ops[rand(0, 3)];
    if (op === '÷') {
      num2 = rand(2, 9); answer = rand(2, 12); num1 = num2 * answer;
    } else if (op === '×') {
      num1 = rand(3, 12); num2 = rand(3, 12); answer = num1 * num2;
    } else {
      num1 = rand(10, 60); num2 = rand(5, 50);
      if (op === '−' && num2 > num1) [num1, num2] = [num2, num1];
      answer = op === '+' ? num1 + num2 : num1 - num2;
    }
  }
  return { text: `${num1} ${op} ${num2} = ?`, answer };
}

// ─────────────────────────────────────────
//  WRONG ANSWERS  (plausible distractors)
// ─────────────────────────────────────────
function genWrongs(correct, count) {
  const set = new Set();
  const spread = Math.max(4, Math.round(Math.abs(correct) * 0.25) + 3);
  let tries = 0;
  while (set.size < count && tries < 200) {
    tries++;
    const d = Math.floor(Math.random() * spread * 2) - spread;
    const c = correct + (d === 0 ? 1 : d);
    if (c !== correct && c >= 0) set.add(c);
  }
  return [...set];
}

// ─────────────────────────────────────────
//  BUBBLE COLOURS
// ─────────────────────────────────────────
const PALETTES = [
  ['#4fc3f7','#0277bd'],
  ['#81c784','#2e7d32'],
  ['#ce93d8','#6a1b9a'],
  ['#ffb74d','#e65100'],
  ['#f48fb1','#ad1457'],
  ['#80cbc4','#00695c'],
  ['#a5d6a7','#1b5e20'],
  ['#90caf9','#1565c0'],
];

// ─────────────────────────────────────────
//  SPAWN BUBBLES
// ─────────────────────────────────────────
function spawnBubbles() {
  if (!G.currentQ) return;
  G.spawning = true;
  G.hintShown = false;

  const gameArea = document.getElementById('game-area');
  G.bubbles.forEach(b => b.el.remove());
  G.bubbles = [];

  const wrongs = genWrongs(G.currentQ.answer, BUBBLE_COUNT - 1);
  const vals = [G.currentQ.answer, ...wrongs];
  for (let i = vals.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [vals[i], vals[j]] = [vals[j], vals[i]];
  }

  const areaW = gameArea.clientWidth;
  const areaH = gameArea.clientHeight;
  const baseSpeed = 38 + G.level * 9 +
    (G.difficulty === 'hard' ? 12 : G.difficulty === 'medium' ? 5 : 0);

  vals.forEach((val, idx) => {
    setTimeout(() => {
      if (G.screen !== 'game') return;
      const size = 68 + Math.floor(Math.random() * 24);
      const [c1, c2] = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const el = document.createElement('div');
      el.className = 'bubble';
      el.style.cssText = `
        width:${size}px; height:${size}px;
        background: radial-gradient(circle at 35% 30%, ${c1}, ${c2});
        font-size:${Math.max(15, Math.round(size * 0.31))}px;
      `;
      el.textContent = String(val);

      const margin = size + 10;
      const x = Math.max(10, Math.min(areaW - margin, Math.random() * (areaW - margin)));
      const y = areaH + size + Math.random() * 60;

      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      gameArea.appendChild(el);

      const speed = baseSpeed + Math.random() * 18;
      const isCorrect = val === G.currentQ.answer;
      const bub = { id: G.nextId++, value: val, x, y, size, speed, el, popped: false, correct: isCorrect };
      el.addEventListener('click', () => onBubbleClick(bub));
      G.bubbles.push(bub);

      if (idx === vals.length - 1) G.spawning = false;
    }, idx * 280);
  });

  G.qStartTime = Date.now();
  G.timerLeft = G.timerSec;
}

// ─────────────────────────────────────────
//  BUBBLE CLICK
// ─────────────────────────────────────────
function onBubbleClick(b) {
  if (b.popped || G.paused || G.screen !== 'game') return;
  G.attemptsTotal++;

  if (b.correct) {
    G.correctTotal++;
    G.correctThisLevel++;
    G.combo++;

    const elapsed = (Date.now() - G.qStartTime) / 1000;
    const speedBonus = Math.max(0, Math.round(60 - elapsed * 8));
    const comboMult = Math.min(G.combo, 5);
    const pts = Math.round((100 + speedBonus) * G.level * (1 + (comboMult - 1) * 0.2));
    G.score += pts;

    showPtsPopup(b, pts);
    sfx.pop();
    popBubble(b);

    G.bubbles.forEach(o => { if (!o.popped) { o.popped = true; fadeOutBubble(o); } });
    updateHUD();

    if (G.correctThisLevel >= CORRECT_PER_LEVEL) {
      G.level++;
      G.correctThisLevel = 0;
      G.timerSec = Math.max(12, G.timerSec - 2);
      sfx.levelup();
      showLevelBanner();
    }
    setTimeout(nextQuestion, 750);

  } else {
    G.combo = 0;
    sfx.wrong();
    b.el.classList.add('wrong-hit');
    setTimeout(() => b.el.classList.remove('wrong-hit'), 500);
    loseLife();
    updateHUD();
  }
}

function popBubble(b) {
  b.popped = true;
  b.el.classList.add('popping');
  setTimeout(() => b.el.remove(), 400);
}

function fadeOutBubble(b) {
  b.el.style.transition = 'opacity 0.35s ease';
  b.el.style.opacity = '0';
  setTimeout(() => b.el.remove(), 380);
}

function showPtsPopup(b, pts) {
  const el = document.createElement('div');
  el.className = 'pts-pop';
  el.textContent = `+${pts}`;
  el.style.left = `${b.x + b.size / 2 - 20}px`;
  el.style.top = `${b.y + b.size / 2 - 20}px`;
  document.getElementById('game-area').appendChild(el);
  setTimeout(() => el.remove(), 950);
}

// ─────────────────────────────────────────
//  LIVES
// ─────────────────────────────────────────
function loseLife() {
  G.lives--;
  const gs = document.getElementById('screen-game');
  gs.classList.add('shake-anim');
  setTimeout(() => gs.classList.remove('shake-anim'), 560);
  if (G.lives <= 0) endGame();
}

// ─────────────────────────────────────────
//  NEXT QUESTION
// ─────────────────────────────────────────
function nextQuestion() {
  if (G.screen !== 'game') return;
  G.currentQ = genQuestion();
  document.getElementById('question-text').textContent = G.currentQ.text;
  resetTimerBar();
  spawnBubbles();
}

// ─────────────────────────────────────────
//  TIMER BAR
// ─────────────────────────────────────────
function resetTimerBar() {
  G.timerLeft = G.timerSec;
  const fill = document.getElementById('timer-fill');
  fill.style.width = '100%';
  fill.classList.remove('warning');
}

function updateTimerBar(delta) {
  G.timerLeft = Math.max(0, G.timerLeft - delta);
  const pct = G.timerLeft / G.timerSec;
  const fill = document.getElementById('timer-fill');
  fill.style.width = `${pct * 100}%`;
  if (pct < 0.3) fill.classList.add('warning');
  else fill.classList.remove('warning');

  if (G.timerLeft <= 5 && Math.round(G.timerLeft) !== Math.round(G.timerLeft + delta)) sfx.tick();

  if (G.timerLeft <= 0) {
    sfx.escape();
    G.bubbles.forEach(b => { if (!b.popped) { b.popped = true; fadeOutBubble(b); } });
    G.combo = 0;
    loseLife();
    updateHUD();
    if (G.lives > 0) setTimeout(nextQuestion, 700);
  }
}

// ─────────────────────────────────────────
//  GAME LOOP
// ─────────────────────────────────────────
function gameLoop(ts) {
  if (G.screen !== 'game') return;

  const delta = Math.min((ts - G.lastTs) / 1000, 0.1);
  G.lastTs = ts;

  if (!G.paused) {
    updateTimerBar(delta);
    let correctEscaped = false;

    for (const b of G.bubbles) {
      if (b.popped) continue;
      b.y -= b.speed * delta;
      b.el.style.top = `${b.y}px`;

      if (b.correct && !G.hintShown && G.timerLeft < G.timerSec * 0.4) {
        G.hintShown = true;
        b.el.classList.add('hint-glow');
      }
      if (b.y < -(b.size + 5)) {
        b.popped = true;
        b.el.remove();
        if (b.correct) correctEscaped = true;
      }
    }

    if (correctEscaped && G.screen === 'game') {
      sfx.escape();
      G.combo = 0;
      G.bubbles.forEach(o => { if (!o.popped) { o.popped = true; fadeOutBubble(o); } });
      loseLife();
      updateHUD();
      if (G.lives > 0) setTimeout(nextQuestion, 700);
    }

    G.bubbles = G.bubbles.filter(b => !b.popped);
  }

  G.raf = requestAnimationFrame(gameLoop);
}

// ─────────────────────────────────────────
//  LEVEL BANNER
// ─────────────────────────────────────────
function showLevelBanner() {
  const el = document.createElement('div');
  el.className = 'level-banner';
  el.textContent = `🌟 Level ${G.level}!`;
  document.getElementById('game-area').appendChild(el);
  setTimeout(() => el.remove(), 1700);
}

// ─────────────────────────────────────────
//  HUD UPDATE
// ─────────────────────────────────────────
function updateHUD() {
  document.getElementById('hud-score').textContent = String(G.score);
  document.getElementById('hud-level').textContent = String(G.level);
  document.getElementById('hud-lives').textContent =
    '❤️'.repeat(Math.max(0, G.lives)) + '🖤'.repeat(Math.max(0, 3 - G.lives));

  const comboPill = document.getElementById('hud-combo-pill');
  if (G.combo >= 2) {
    comboPill.classList.add('visible');
    document.getElementById('hud-combo').textContent = `x${G.combo}`;
  } else {
    comboPill.classList.remove('visible');
  }
}

// ─────────────────────────────────────────
//  START GAME
// ─────────────────────────────────────────
function startGame() {
  Object.assign(G, {
    score: 0, lives: 3, level: 1, correctTotal: 0, attemptsTotal: 0,
    correctThisLevel: 0, combo: 0, bubbles: [], nextId: 0, paused: false,
    timerSec: 30, timerLeft: 30,
  });
  cancelAnimationFrame(G.raf);
  document.getElementById('game-area').innerHTML = '<div class="sea-floor"></div>';
  updateHUD();
  showScreen('game');

  G.currentQ = genQuestion();
  document.getElementById('question-text').textContent = G.currentQ.text;
  resetTimerBar();
  G.lastTs = performance.now();
  G.raf = requestAnimationFrame(gameLoop);
  spawnBubbles();
}

// ─────────────────────────────────────────
//  END GAME
// ─────────────────────────────────────────
function endGame() {
  cancelAnimationFrame(G.raf);
  sfx.gameover();
  G.bubbles.forEach(b => b.el.remove());
  G.bubbles = [];

  const accuracy = G.attemptsTotal > 0
    ? Math.round((G.correctTotal / G.attemptsTotal) * 100) : 0;
  saveGameToDB(accuracy);

  document.getElementById('result-name').textContent = `Well played, ${G.playerName}!`;
  document.getElementById('result-score').textContent = String(G.score);
  document.getElementById('stat-level').textContent = String(G.level);
  document.getElementById('stat-correct').textContent = String(G.correctTotal);
  document.getElementById('stat-accuracy').textContent = `${accuracy}%`;

  document.getElementById('result-hs').textContent = '';
  document.getElementById('result-emoji').textContent = '🎮';
  document.getElementById('result-title').textContent = 'Game Over!';

  showScreen('result');
}

function saveGameToDB(percentage) {
  const username = localStorage.getItem('username') || G.playerName || 'Player';
  fetch('/api/save-play', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username,
      gameName: 'bubble-game',
      score: G.score,
      percentage
    })
  }).then(() => {
    const leaderboard = document.getElementById('leaderboard');
    if (leaderboard && leaderboard.reloadLeaderboard) leaderboard.reloadLeaderboard();
  }).catch(err => console.log('Error saving game:', err));
}

// ─────────────────────────────────────────
//  LEADERBOARD  (localStorage)
// ─────────────────────────────────────────
function loadBoard(d) {
  try { return JSON.parse(localStorage.getItem(`bpm_lb_${d}`) || '[]'); } catch { return []; }
}

function saveScore() {
  const board = loadBoard(G.difficulty);
  board.push({ name: G.playerName, score: G.score, level: G.level, date: new Date().toLocaleDateString() });
  board.sort((a, b) => b.score - a.score);
  board.splice(10);
  localStorage.setItem(`bpm_lb_${G.difficulty}`, JSON.stringify(board));
}

function getHighScore(d) {
  const b = loadBoard(d);
  return b.length ? b[0].score : 0;
}

function renderBoard(d) {
  const board = loadBoard(d);
  const list = document.getElementById('lb-list');
  if (!board.length) {
    list.innerHTML = '<p class="lb-empty">No scores yet — be the first!</p>';
    return;
  }
  list.innerHTML = board.map((e, i) => `
    <div class="lb-entry ${i===0?'gold':i===1?'silver':i===2?'bronze':''}">
      <span class="lb-rank">${i===0?'🥇':i===1?'🥈':i===2?'🥉':`#${i+1}`}</span>
      <span class="lb-name">${e.name}</span>
      <span class="lb-score">${e.score}</span>
      <span class="lb-meta">Lvl ${e.level} · ${e.date}</span>
    </div>
  `).join('');
}

function openLeaderboard(activeDiff) {
  showScreen('leaderboard');
  createLeaderboard('leaderboard', 'bubble-game', { compact: true });
}

// ─────────────────────────────────────────
//  BACKGROUND BUBBLES (welcome screen deco)
// ─────────────────────────────────────────
function initBgBubbles() {
  const c = document.getElementById('bg-bubbles');
  c.innerHTML = '';
  for (let i = 0; i < 18; i++) {
    const b = document.createElement('div');
    b.className = 'bg-bub';
    const s = 16 + Math.random() * 55;
    b.style.cssText = `
      width:${s}px; height:${s}px;
      left:${Math.random()*100}%;
      animation-duration:${5+Math.random()*9}s;
      animation-delay:${Math.random()*6}s;
      opacity:${0.15+Math.random()*0.25};
    `;
    c.appendChild(b);
  }
}

// ─────────────────────────────────────────
//  EVENTS
// ─────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initBgBubbles();

  document.addEventListener('pointerdown', () => getACtx());

  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      G.difficulty = btn.getAttribute('data-diff');
    });
  });

  document.getElementById('btn-start').addEventListener('click', () => {
    const inp = document.getElementById('player-name');
    G.playerName = inp.value.trim() || 'Player';
    startGame();
  });

  document.getElementById('btn-leaderboard-main').addEventListener('click', () => {
    openLeaderboard(G.difficulty);
  });

  document.getElementById('btn-again').addEventListener('click', () => {
    showScreen('welcome');
    initBgBubbles();
  });

  document.getElementById('btn-choose-result').addEventListener('click', () => {
    window.location.href = '../choose.html';
  });

  document.getElementById('btn-result-lb').addEventListener('click', () => {
    openLeaderboard(G.difficulty);
  });

  document.getElementById('btn-back').addEventListener('click', () => {
    showScreen('welcome');
    initBgBubbles();
  });

  document.getElementById('player-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('btn-start').click();
  });
});
