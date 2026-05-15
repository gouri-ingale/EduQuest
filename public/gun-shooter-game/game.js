/* game.js
   Neon Cyber Shooter Quiz
   - 5 questions, 10 points each
   - gun narrow + small, boxes fall slowly
   - question tracker top-right, score bottom-right
   - auto-advance when boxes pass bottom
*/

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width  = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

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
    options: ["#", "//", "/* */", "<!-- -->"],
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
let boxes = [];      // falling answer boxes
let bullets = [];
let isRunning = false;

// Player (gun) - narrow & short
const gun = {
  w: 40,
  h: 60,
  x: window.innerWidth/2 - 20,
  y: window.innerHeight - 110,
  speed: 14
};

// UI elements
const startBtn = document.getElementById('startBtn');
const startScreen = document.getElementById('startScreen');
const gameContainer = document.getElementById('gameContainer');
const endScreen = document.getElementById('endScreen');
const playAgainBtn = document.getElementById('playAgain');
const goBackBtn = document.getElementById('goBack');
const chooseGameBtn = document.getElementById('chooseGame');
const questionBox = document.getElementById('questionBox');
const questionTracker = document.getElementById('questionTracker');
const scoreBox = document.getElementById('scoreBox');
const finalScore = document.getElementById('finalScore');

// spawn boxes for current question (3 or 4 options depending on data)
function spawnBoxes() {
  boxes = [];
  const q = QUESTIONS[currentIndex];
  const count = q.options.length;
  const laneW = Math.min(220, Math.floor(window.innerWidth / Math.max(4, count)) ); // responsive width
  const startX = Math.max(80, (window.innerWidth - (count * (laneW + 40))) / 2);
  for (let i=0; i<count; i++) {
    boxes.push({
      text: q.options[i],
      idx: i,
      x: startX + i * (laneW + 40),
      y: -90 - Math.random()*80,
      w: laneW,
      h: 64,
      vy: 1.3  // slightly slower
    });
  }
  updateUI();
}

// update text UI
function updateUI(){
  questionBox.textContent = QUESTIONS[currentIndex].q;
  questionTracker.textContent = `Question: ${currentIndex+1} / ${QUESTIONS.length}`;
  scoreBox.textContent = `Score: ${score}`;
}

// start
startBtn.addEventListener('click', ()=> {
  startScreen.classList.add('hidden');
  gameContainer.classList.remove('hidden');
  isRunning = true;
  currentIndex = 0;
  score = 0;
  fitCanvas();
  spawnBoxes();
  updateUI();
  loop();
});

// controls
const keys = { left:false, right:false, shoot:false };
window.addEventListener('keydown', (e)=>{
  if(e.key === 'ArrowLeft') keys.left = true;
  if(e.key === 'ArrowRight') keys.right = true;
  if(e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space') {
    shoot();
  }
});
window.addEventListener('keyup', (e)=>{
  if(e.key === 'ArrowLeft') keys.left = false;
  if(e.key === 'ArrowRight') keys.right = false;
});

// shoot
function shoot(){
  bullets.push({
    x: gun.x + gun.w/2 - 4,
    y: gun.y - 8,
    w: 8, h: 14,
    vy: 10
  });
}

// check collisions and progress
function checkCollisions(){
  // bullets vs boxes
  for (let bi = bullets.length-1; bi >= 0; bi--) {
    const b = bullets[bi];
    for (let ai = boxes.length-1; ai >= 0; ai--) {
      const box = boxes[ai];
      if (b.x < box.x + box.w && b.x + b.w > box.x && b.y < box.y + box.h && b.y + b.h > box.y) {
        // hit
        bullets.splice(bi,1);
        if (box.idx === QUESTIONS[currentIndex].correct) {
          score += 10;
        }
        // move to next question after short delay
        boxes = [];
        setTimeout(nextQuestion, 350);
        return;
      }
    }
  }

  // if any box reached bottom -> auto next question
  for (let i=0;i<boxes.length;i++){
    if (boxes[i].y > window.innerHeight - 140) {
      boxes = [];
      setTimeout(nextQuestion, 250);
      return;
    }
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
        gameName: "shooter-game",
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
  spawnBoxes();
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
  spawnBoxes(); updateUI();
  isRunning = true; loop();
});
goBackBtn.addEventListener('click', ()=>{
  location.reload();
});
chooseGameBtn.addEventListener('click', ()=>{
  window.location.href = '../choose.html';
});

// main render loop
function loop(){
  if (!isRunning) return;
  // update positions
  if (keys.left) gun.x -= gun.speed;
  if (keys.right) gun.x += gun.speed;
  const minX = 6, maxX = window.innerWidth - gun.w - 6;
  gun.x = Math.max(minX, Math.min(maxX, gun.x));

  bullets.forEach((b,i)=> {
    b.y -= b.vy;
    if (b.y + b.h < -20) bullets.splice(i,1);
  });

  boxes.forEach(box => box.y += box.vy);

  checkCollisions();

  // draw
  render();

  requestAnimationFrame(loop);
}

// rendering
function render(){
  // clear
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // faint scanlines background on canvas for subtle motion
  const w = window.innerWidth, h = window.innerHeight;
  ctx.save();
  ctx.globalAlpha = 0.06;
  for (let y=0;y<h;y+=6) ctx.fillRect(0,y,w,1);
  ctx.restore();

  // draw boxes
  boxes.forEach(box => {
    // body
    roundRect(ctx, box.x, box.y, box.w, box.h, 10, true, false, '#071018');
    // neon border
    ctx.strokeStyle = 'rgba(255,72,196,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    // text
    // centered single-line text
    ctx.fillStyle = '#eaf9ff';
    ctx.font = '16px Inter, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(box.text, box.x + box.w / 2, box.y + box.h / 2);

  });
  // bullets
  bullets.forEach(b=>{
    ctx.fillStyle = '#7af0ff';
    ctx.fillRect(b.x, b.y, b.w, b.h);
  });

  // gun
  ctx.fillStyle = '#bb48ff';
  ctx.fillRect(gun.x, gun.y, gun.w, gun.h);
  // small barrel
  ctx.fillStyle = '#eaf9ff';
  ctx.fillRect(gun.x + gun.w/2 - 4, gun.y - 10, 8, 10);

  // HUD (rendered via DOM mostly)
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

// text wrapping utility
function wrapText(ctx, text, x, y, maxWidth, lineHeight){
  const words = text.split(' ');
  let line = '';
  let cy = y - lineHeight/2;
  for (let n=0; n<words.length; n++){
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0){
      ctx.fillText(line.trim(), x + maxWidth/2 - (maxWidth/2 - maxWidth/2), cy);
      line = words[n] + ' ';
      cy += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.textAlign = 'left';
  ctx.fillText(line.trim(), x + 6, cy);
}

// initialize UI text on load
function initUI(){
  questionBox.textContent = QUESTIONS[currentIndex].q;
  questionTracker.textContent = `Question: ${currentIndex+1} / ${QUESTIONS.length}`;
  scoreBox.textContent = `Score: ${score}`;
}
initUI();
