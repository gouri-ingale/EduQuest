/* Game Logic – Coding Race */

const questions = [
  { 
    prompt: "Write code to print 'Hello World' in Java.", 
    pattern: /hello\s*world/i 
  },
  { 
    prompt: "Write code to print 'Hello World' in Python.", 
    pattern: /print\s*\(?.*hello\s*world.*\)?/i 
  },
  { 
    prompt: "Write code to print 'Hello World' in JavaScript.", 
    pattern: /console\.log\s*\(?.*hello\s*world.*\)?/i 
  },
  { 
    prompt: "Write code to print 'Hello World' in C.", 
    pattern: /printf\s*\(?.*hello\s*world.*\)?|puts\s*\(?.*hello\s*world.*\)?/i 
  },
  { 
    prompt: "Write HTML that displays 'Hello World' on the page.", 
    pattern: /<\s*body[^>]*>[\s\S]*hello\s*world[\s\S]*<\/\s*body\s*>|hello\s*world/i 
  }
];


let idx = 0;
let progressPct = 0;

const runner = document.querySelector('.runner');
const questionText = document.getElementById('question-text');
const answerBox = document.getElementById('answer-box');

const startBtn = document.getElementById('startBtn');
const submitBtn = document.getElementById('submitBtn');

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

function startGame() {
  idx = 0;
  progressPct = 0;
  runner.style.left = "18px";
  showScreen('screen-game');
  updateQuestion();
}

function updateQuestion() {
  questionText.textContent = questions[idx].prompt;
  answerBox.value = "";
  answerBox.focus();
}

function submitAnswer() {
  const val = answerBox.value.trim();
  const ok = questions[idx].pattern.test(val);

  if (!ok) {
    runner.classList.add("shake");
    setTimeout(() => runner.classList.remove("shake"), 600);
    showResult(false);
    return;
  }

  moveRunner();

  idx++;
  if (idx >= questions.length) {
    showResult(true);
    return;
  }

  updateQuestion();
}

function moveRunner() {
  progressPct += Math.round(100 / questions.length);
  const track = document.querySelector('.track');
  const maxLeft = track.clientWidth - runner.clientWidth - 28;

  const leftPx = Math.round((progressPct / 100) * maxLeft);
  runner.style.left = `${18 + leftPx}px`;
}

function showResult(win) {
  const text = document.getElementById("result-text");
  const score = win ? questions.length * 10 : idx * 10;
  const percentage = Math.round((score / (questions.length * 10)) * 100);

  if (win) {
    text.innerText = "Yeahh! You reached the destination 🎉";
    text.classList.add("win-glow");
    launchConfetti();
  } else {
    text.innerText = "Oops! Wrong syntax — failed to reach destination 😢";
    text.classList.remove("win-glow");
  }
   // SAVE GAME TO DB
  fetch("/api/save-play", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: localStorage.getItem("username"),
      gameName: "coding-race-game",
      score,
      percentage
    })
  }).then(() => {
    const leaderboard = document.getElementById("leaderboard");
    if (leaderboard && leaderboard.reloadLeaderboard) leaderboard.reloadLeaderboard();
  });

  showScreen('screen-result');
}

/* Confetti for win */
function launchConfetti() {
  for (let i = 0; i < 45; i++) {
    const c = document.createElement("div");
    c.classList.add("confetti");
    c.style.left = Math.random() * 100 + "vw";
    c.style.width = "8px";
    c.style.height = "12px";
    c.style.background = `hsl(${Math.random() * 360}, 85%, 60%)`;
    c.style.animation = `fall ${2 + Math.random() * 3}s linear forwards`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

/* Events */
startBtn.addEventListener("click", startGame);
submitBtn.addEventListener("click", submitAnswer);

answerBox.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") submitAnswer();
});

/* Default screen */
showScreen('screen-instructions');
