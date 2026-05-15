// Programming Word Builder: drag letters to form answers to programming questions
const qs = [
  {q: 'OOP concept for creating parent-child relationship', ans: 'inheritance', hint: 'Think "is-a" relationship'},
  {q: 'Process of finding and fixing bugs in code', ans: 'debugging', hint: 'Use breakpoints and logs'},
  {q: 'Structure used to store key-value pairs', ans: 'dictionary', hint: 'Python mapping type'},
  {q: 'Algorithm that divides problem into subproblems', ans: 'divideandconquer', hint: 'Merge sort, quicksort'},
  {q: 'Keyword to create a function in JavaScript', ans: 'function', hint: 'Starts with keyword function'},
  {q: 'Concept: hiding internal details and exposing interface', ans: 'encapsulation', hint: 'Related to access control'},
  {q: 'A list where elements are added or removed from top', ans: 'stack', hint: 'LIFO'},
  {q: 'A traversal order: left, root, right', ans: 'inorder', hint: 'Binary tree traversal'},
  {q: 'Database language to query and manipulate records', ans: 'sql', hint: 'Structured Query Language'},
  {q: 'Java concept enabling multiple methods with same name', ans: 'polymorphism', hint: 'Many forms'},
  {q: 'Non-linear data structure storing data hierarchically', ans: 'tree', hint: 'Binary Search example'},
  {q: 'Model representing real world entities', ans: 'object', hint: 'Contains fields + methods'},
  {q: 'Network model where each node is connected to many', ans: 'graph', hint: 'Dijkstra uses this'},
  {q: 'Languages executed line by line', ans: 'interpreted', hint: 'Python, JS, Ruby'},
  {q: 'Data structure supporting FIFO', ans: 'queue', hint: 'First In First Out'},
];

let level = 1;
let score = 0;
const levelEl = document.getElementById('level');
const scoreEl = document.getElementById('score');
const questionEl = document.getElementById('question');
const lettersDiv = document.getElementById('letters');
const slotsDiv = document.getElementById('slots');
const nextBtn = document.getElementById('next');
const skipBtn = document.getElementById('skip');
const timerBar = document.getElementById('timerBar');
const timeText = document.getElementById('timeText');
const hintEl = document.getElementById('hint');
const body = document.body;

let current;
let timeLeft = 0;
let timerInterval = null;

function showGameOver() {
  const username = localStorage.getItem("username"); // stored at login
  const percentage = Math.round((level / qs.length) * 100);

  fetch("/api/save-play", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: username,
      gameName: "word-builder-game",
      score,
      percentage
    })
  }).then(() => {
    const leaderboard = document.getElementById("leaderboard");
    if (leaderboard && leaderboard.reloadLeaderboard) leaderboard.reloadLeaderboard();
  });

  body.innerHTML = `
    <div style="text-align:center;padding:50px;font-size:26px;color:#fff;">
      <h1 style="color:#7dd3fc;">Game Over</h1>
      <h2>Your Final Score: <span style="color:#facc15">${score}</span></h2>
      <button onclick="location.reload()" style="margin-top:20px;padding:14px 24px;border-radius:10px;background:#7dd3fc;color:#03202f;font-weight:700;font-size:18px;cursor:pointer;border:0">Restart Game</button>
      <button onclick="window.location.href='../choose.html'" style="margin-top:20px;margin-left:10px;padding:14px 24px;border-radius:10px;background:transparent;color:#7dd3fc;font-weight:700;font-size:18px;cursor:pointer;border:1px solid #7dd3fc">Choose Game</button>
      <div id="leaderboard"></div>
    </div>
  `;

  createLeaderboard("leaderboard", "word-builder-game", { compact: true });
}

function setupLevel(){
  levelEl.textContent = level;
  scoreEl.textContent = score;

  current = qs[(level-1) % qs.length];
  questionEl.textContent = current.q;
  hintEl.textContent = current.hint || '';
  prepareAnswer(current.ans);

  // TIMER logic: Early levels = more time
  const startTime = Math.max(8, 24 - (level * 2)); // starts 24s decreases each level
  startTimer(startTime);

  nextBtn.disabled = true;
}

function prepareAnswer(ans){
  const letters = ans.split('');

  slotsDiv.innerHTML = '';
  letters.forEach((_ch,i)=>{
    const s = document.createElement('div');
    s.className = 'slot';
    s.dataset.pos = i;
    s.addEventListener('dragover', e=> e.preventDefault());
    s.addEventListener('drop', onDropSlot);
    slotsDiv.appendChild(s);
  });

  const extras = 'abcdefghijklmnopqrstuvwxyz';
  let pool = letters.slice();

  for(let i=0;i<Math.min(6, Math.floor(level/1));i++){
    pool.push(extras[Math.floor(Math.random()*extras.length)]);
  }

  pool = pool.sort(()=>Math.random()-0.5);
  lettersDiv.innerHTML = '';

  pool.forEach((ch, idx)=>{
    const d = document.createElement('div');
    d.className = 'let';
    d.draggable = true;
    d.textContent = ch.toUpperCase();
    d.dataset.letter = ch;
    d.addEventListener('dragstart', e=> e.dataTransfer.setData('text/plain', ch));
    d.addEventListener('click', ()=> pickLetterFromPool(d));
    lettersDiv.appendChild(d);
  });
}

function onDropSlot(e){
  const ch = e.dataTransfer.getData('text/plain');
  const slot = e.currentTarget;
  if(!ch) return;

  slot.textContent = ch.toUpperCase();
  slot.classList.add('filled');

  const pool = Array.from(lettersDiv.children);
  const found = pool.find(el=> el.dataset.letter === ch);
  if(found) found.remove();
  checkAnswer();
}

function pickLetterFromPool(tile){
  const ch = tile.dataset.letter;
  const empty = Array.from(slotsDiv.children).find(s=> !s.textContent);
  if(!empty) return;

  empty.textContent = ch.toUpperCase();
  empty.classList.add('filled');
  tile.remove();
  checkAnswer();
}

function checkAnswer(){
  const filled = Array.from(slotsDiv.children).map(s=> s.textContent? s.textContent.toLowerCase() : '');
  if(filled.join('') === current.ans){
    clearInterval(timerInterval);
    const rem = Math.max(1, Math.round(timeLeft));
    score += 10 + rem * 2 + (level-1);
    scoreEl.textContent = score;
    flashSuccess();
    nextBtn.disabled = false;
  }
}

function flashSuccess(){
  document.body.animate([{filter:'brightness(1)'},{filter:'brightness(1.4)'},{filter:'brightness(1)'}],{duration:600});
}

function startTimer(seconds){
  if(timerInterval) clearInterval(timerInterval);
  timeLeft = seconds;
  updateTimerBar();

  timerInterval = setInterval(()=>{
    timeLeft -= 0.2;
    if(timeLeft <= 0){
      clearInterval(timerInterval);

      showGameOver();
    }
    updateTimerBar();
  },200);
}

function updateTimerBar(){
  const pct = Math.max(0, timeLeft / 24);
  timerBar.style.width = (pct*100) + '%';
  timeText.textContent = Math.ceil(timeLeft) + 's';
}

nextBtn.addEventListener('click', () => {
  if (level >= qs.length) {
    showGameOver();
  } else {
    level++;
    setupLevel();
  }
});

skipBtn.addEventListener('click', () => {
  if (level >= qs.length) {
    showGameOver();
  } else {
    level++;
    setupLevel();
  }
});


setupLevel();
document.addEventListener("keydown", (e) => {
  const letter = e.key.toLowerCase();
  if (!letter.match(/^[a-z]$/)) return;   // only A-Z

  const tile = Array.from(lettersDiv.children).find(el => el.dataset.letter === letter);
  if (!tile) return; // letter not in pool

  const empty = Array.from(slotsDiv.children).find(s => !s.textContent);
  if (!empty) return;

  empty.textContent = letter.toUpperCase();
  empty.classList.add("filled");
  tile.remove();
  checkAnswer();
});
