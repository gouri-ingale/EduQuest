const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  // Physical pixel size
  canvas.width  = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  // CSS size
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  // Scale drawing operations to physical pixels
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Helper to get logical (CSS) canvas size used for layout/hit testing
function getLogicalSize() {
  // rect.width/height are CSS pixels
  const rect = canvas.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

// Game state
const QUESTIONS = [
  {
    q: "Which keyword is used to create a class in Java?",
    options: ["make", "class", "new", "object"],
    correct: 1
  },
  {
    q: "Which data type is used to store whole numbers in Java?",
    options: ["int", "float", "char", "String"],
    correct: 0
  },
  {
    q: "Which method is the entry point of a Java program?",
    options: [
      "main()",
      "start()",
      "run()",
      "execute()"
    ],
    correct: 0
  },
  {
    q: "Which symbol is used for single-line comments in Java?",
    options: ["#", "//", "/* */", ""],
    correct: 1
  },
  {
    q: "Which keyword is used to create an object in Java?",
    options: ["create", "build", "new", "init"],
    correct: 2
  }
];

let currentIndex = 0;
let score = 0;
let options = [];
let isRunning = false;
let startTime = 0;
const TIME_LIMIT = 6000; // ms

// UI elements
const startBtn = document.getElementById('startBtn');
const startScreen = document.getElementById('startScreen');
const gameContainer = document.getElementById('gameContainer');
const endScreen = document.getElementById('endScreen');
const playAgainBtn = document.getElementById('playAgain');
const goBackBtn = document.getElementById('goBack');
const questionBox = document.getElementById('questionBox');
const questionTracker = document.getElementById('questionTracker');
const scoreBox = document.getElementById('scoreBox');
const finalScore = document.getElementById('finalScore');

function spawnOptions() {
  options = [];
  const q = QUESTIONS[currentIndex];
  const count = q.options.length;
  const radius = 40;


  const { width: logicalW, height: logicalH } = getLogicalSize();

  const spacing = radius * 4;
  const totalWidth = count * radius * 2 + (count - 1) * (spacing - radius * 2);
  const startX = (logicalW - totalWidth) / 2 + radius;

  const distance = logicalH - 100 + radius * 2;
  const vyPerMs = distance / TIME_LIMIT;

  for (let i = 0; i < count; i++) {
    options.push({
      text: q.options[i],
      idx: i,

      x: startX + i * spacing,
      y: -radius * 2 - Math.random() * 50,
      r: radius,
      vyMs: vyPerMs
    });
  }
  updateUI();
  startTime = performance.now();
  isRunning = true;
}


function updateUI(){
  questionBox.textContent = QUESTIONS[currentIndex].q;
  questionTracker.textContent = `Question: ${currentIndex+1} / ${QUESTIONS.length}`;
  scoreBox.textContent = `Score: ${score}`;
}

startBtn.addEventListener('click', ()=> {
  startScreen.classList.add('hidden');
  gameContainer.classList.remove('hidden');
  fitCanvas();
  currentIndex = 0;
  score = 0;
  spawnOptions();
  updateUI();
  // reset lastTime to avoid a huge delta on the first frame
  lastTime = performance.now();
  requestAnimationFrame(loop);
});

// Pointer / click handling (pointerdown covers mouse + touch + pen)
function getEventPos(evt) {
  // Accept PointerEvent or MouseEvent
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;   // physical / CSS
  const scaleY = canvas.height / rect.height;

  let clientX, clientY;
  if (evt.touches && evt.touches.length) {
    clientX = evt.touches[0].clientX;
    clientY = evt.touches[0].clientY;
  } else {
    clientX = evt.clientX;
    clientY = evt.clientY;
  }

  // Convert to canvas *logical* CSS coordinates by mapping to rect then dividing by DPR
  // But since our option positions are stored in CSS (logical) pixels, map to CSS pixels:
  const cssX = clientX - rect.left;
  const cssY = clientY - rect.top;

  return { x: cssX, y: cssY };
}

function tryHandlePointer(evt) {
  if (!isRunning || options.length === 0) return;
  const pos = getEventPos(evt);

  // iterate backwards to prefer top-most option (if they overlap visually)
  for (let i = options.length - 1; i >= 0; i--) {
    const opt = options[i];
    const dx = pos.x - opt.x;
    const dy = pos.y - opt.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= opt.r) {
      // Prevent multiple events from the same touch/click
      evt.preventDefault && evt.preventDefault();
      handleAnswer(opt.idx);
      return;
    }
  }
}

// pointerdown is preferred (works for touch and mouse)
canvas.addEventListener('pointerdown', tryHandlePointer);
// fallback for older browsers or click-only
canvas.addEventListener('click', tryHandlePointer);

// Process the answer
function handleAnswer(clickedIndex) {
  if (!isRunning) return;
  // Halt game state immediately to prevent click bleed and timeout race
  isRunning = false;

  if (clickedIndex === QUESTIONS[currentIndex].correct) {
    score += 10;
    questionBox.textContent = "CORRECT! +10 Points";
  } else {
    questionBox.textContent = "INCORRECT! Answer was: " + QUESTIONS[currentIndex].options[QUESTIONS[currentIndex].correct];
  }
  updateUI();

  // Clear options immediately for visual feedback
  options = [];
  // Advance to next question after a brief pause
  setTimeout(nextQuestion, 500);
}

// Check for timeout
function checkTimeLimit(currentTime) {
  if (isRunning && currentTime - startTime >= TIME_LIMIT) {
    isRunning = false;
    questionBox.textContent = "Time's up!";
    options = [];
    setTimeout(nextQuestion, 500);
  }
}

// next question / end
function nextQuestion(){
  currentIndex++;
  if (currentIndex >= QUESTIONS.length) {
    const percentage = Math.round((score / (QUESTIONS.length * 10)) * 100);
    fetch("/api/save-play", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: localStorage.getItem("username"),
        gameName: "bubble-game",
        score,
        percentage
      })
    }).then(() => {
      const leaderboard = document.getElementById("leaderboard");
      if (leaderboard && leaderboard.reloadLeaderboard) leaderboard.reloadLeaderboard();
    });

    endGame();
    return;
  }
  spawnOptions();
  // reset lastTime so animation delta is correct
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

// end
function endGame(){
  isRunning = false;
  gameContainer.classList.add('hidden');
  endScreen.classList.remove('hidden');
  finalScore.textContent = `Score: ${score} / ${QUESTIONS.length * 10}`;
}

// restart & go back
playAgainBtn.addEventListener('click', ()=>{
  endScreen.classList.add('hidden');
  gameContainer.classList.remove('hidden');
  currentIndex = 0; score = 0;
  spawnOptions();
  updateUI();
  lastTime = performance.now();
  requestAnimationFrame(loop);
});
goBackBtn.addEventListener('click', ()=>{
  location.reload();
});

// main render loop
let lastTime = performance.now();
function loop(currentTime){
  // Delta time in ms
  const deltaTime = currentTime - lastTime;
  lastTime = currentTime;

  // Update positions in CSS logical pixels
  if (isRunning) {
    options.forEach(opt => opt.y += opt.vyMs * deltaTime);
  }

  // Time limit check
  checkTimeLimit(currentTime);

  // draw
  render();

  // Only continue if running or we still have options visible (transition)
  if (isRunning || options.length > 0) {
    requestAnimationFrame(loop);
  }
}

// rendering
function render(){
  // clear using physical canvas size but with logical coords it's fine
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // Use logical width/height for drawing positions
  const { width: w, height: h } = getLogicalSize();

  // faint scanlines background (draw in logical pixels)
  ctx.save();
  ctx.globalAlpha = 0.06;
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
  ctx.restore();

  // Draw Time Bar at top center
  if (options.length > 0) {
    const elapsed = performance.now() - startTime;
    const progress = Math.min(1, elapsed / TIME_LIMIT);
    const barWidth = 300;
    const barHeight = 8;
    const barX = (w / 2) - (barWidth / 2);
    const barY = 10;

    const currentWidth = barWidth * (1 - progress);

    // Background (empty) bar
    roundRect(ctx, barX, barY, barWidth, barHeight, 4, true, false, 'rgba(255, 72, 196, 0.2)');

    // Progress bar (magenta)
    roundRect(ctx, barX, barY, currentWidth, barHeight, 4, true, false, '#ff48c4');
  }

  // draw circular options
  options.forEach(opt => {
    // Glow
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ff48c4';

    // Body (dark background)
    ctx.fillStyle = 'rgba(7, 16, 24, 0.8)';
    ctx.beginPath();
    ctx.arc(opt.x, opt.y, opt.r, 0, Math.PI * 2);
    ctx.fill();

    // Neon Border
    ctx.restore();
    ctx.strokeStyle = 'rgba(122, 240, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(opt.x, opt.y, opt.r, 0, Math.PI * 2);
    ctx.stroke();

    // Text
    ctx.fillStyle = '#eaf9ff';
    ctx.font = '14px Inter, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    wrapText(ctx, opt.text, opt.x - opt.r, opt.y, opt.r * 2 - 10, 16);
  });
}

// helper: rounded rect
function roundRect(ctx, x, y, w, h, r, fill=true, stroke=false, fillColor='#071018'){
  if (fill){
    ctx.fillStyle = fillColor;
  }
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.arcTo(x+w, y, x+w, y+h, r);
  ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r);
  ctx.arcTo(x, y, x+w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// text wrapping utility (positions in CSS pixels)
function wrapText(ctx, text, x, y, maxWidth, lineHeight){
  const words = text.split(' ');
  let line = '';
  let cy = y - lineHeight / 2;
  ctx.textAlign = 'center';
  const centerX = x + maxWidth / 2;

  for (let n = 0; n < words.length; n++){
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);

    if (metrics.width > maxWidth && n > 0){
      ctx.fillText(line.trim(), centerX, cy);
      line = words[n] + ' ';
      cy += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), centerX, cy);
}

// initialize UI text on load
function initUI(){
  questionBox.textContent = QUESTIONS[currentIndex].q;
  questionTracker.textContent = `Question: ${currentIndex+1} / ${QUESTIONS.length}`;
  scoreBox.textContent = `Score: ${score}`;
}
initUI();
