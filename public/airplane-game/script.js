// Game variables
let canvas, ctx;
let gameRunning = false;
let score = 0;
let distance = 0;
let currentQuestionIndex = 0;
let isAnswered = false;
let lastSpawnTime = 0;
let spawnInterval = 2000; // Spawn new options every 2 seconds

// Airplane properties
const airplane = {
    x: 100,
    y: 300,
    width: 80,
    height: 40,
    speed: 5,
    color: '#E0E0E0'
};

// Square answer boxes
let answerBoxes = [];
const boxSize = 100; // Square size
let boxSpeed = 2;

// Questions database
const questions = [
    {
        question: "What is the capital of France?",
        options: ["London", "Berlin", "Paris", "Madrid"],
        correct: 2
    },
    {
        question: "Which planet is known as the Red Planet?",
        options: ["Venus", "Mars", "Jupiter", "Saturn"],
        correct: 1
    },
    {
        question: "What is the largest mammal in the world?",
        options: ["Elephant", "Blue Whale", "Giraffe", "Polar Bear"],
        correct: 1
    },
    {
        question: "Who wrote 'Romeo and Juliet'?",
        options: ["Dickens", "Shakespeare", "Austen", "Twain"],
        correct: 1
    },
    {
        question: "What is the chemical symbol for gold?",
        options: ["Go", "Gd", "Au", "Ag"],
        correct: 2
    }
];

// DOM elements
const instructions = document.getElementById('instructions');
const startBtn = document.getElementById('start-btn');
const gameCanvas = document.getElementById('game-canvas');
const scoreValue = document.getElementById('score-value');
const distanceValue = document.getElementById('distance-value');
const questionCount = document.getElementById('question-count');
const questionText = document.getElementById('question-text');
const questionNumber = document.getElementById('question-number');
const restartEndBtn = document.getElementById('restart-end-btn');
const chooseGameBtn = document.getElementById('choose-game-btn');
const resultScreen = document.getElementById('result-screen');
const finalScore = document.getElementById('final-score');
const resultMessage = document.getElementById('result-message');
const feedback = document.getElementById('feedback');

// Initialize the game
function init() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    
    // Set canvas size
    canvas.width = 1200;
    canvas.height = 700;
    
    // Event listeners
    startBtn.addEventListener('click', startGame);
    restartEndBtn.addEventListener('click', restartGame);
    chooseGameBtn.addEventListener('click', () => {
        window.location.href = '../choose.html';
    });
    document.addEventListener('keydown', handleKeyDown);
    
    // Load first question
    loadQuestion();
}

// Start the game
function startGame() {
    instructions.style.display = 'none';
    gameRunning = true;
    lastSpawnTime = Date.now();
    gameLoop();
}

// Game loop
function gameLoop() {
    if (!gameRunning) return;
    
    update();
    render();
    requestAnimationFrame(gameLoop);
}

// Update game state
function update() {
    // Update distance
    distance += 0.1;
    distanceValue.textContent = Math.floor(distance);
    
    // Move answer boxes
    answerBoxes.forEach((box, index) => {
        box.x -= boxSpeed;
        
        // Remove boxes that are off screen
        if (box.x + boxSize < 0) {
            answerBoxes.splice(index, 1);
        }
        
        // Check collision
        if (checkCollision(airplane, box)) {
            handleAnswerSelection(box);
        }
    });
    
    // Spawn new answer boxes continuously
    const currentTime = Date.now();
    if (currentTime - lastSpawnTime > spawnInterval && !isAnswered) {
        spawnAnswerBox();
        lastSpawnTime = currentTime;
    }
}

// Render game
function render() {
    // Clear canvas
    ctx.fillStyle = '#1a2980';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw background elements (clouds, etc.)
    drawBackground();
    
    // Draw square answer boxes
    answerBoxes.forEach(box => {
        // Draw square box with neutral color
        ctx.fillStyle = '#4fc3f7';
        ctx.fillRect(box.x, box.y, boxSize, boxSize);
        ctx.strokeStyle = '#1a2980';
        ctx.lineWidth = 3;
        ctx.strokeRect(box.x, box.y, boxSize, boxSize);
        
        // Draw option text inside square
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // Split text if too long
        const text = box.option;
        ctx.fillText(text, box.x + boxSize/2, box.y + boxSize/2);
    });
    
    // Draw airplane
    drawAirplane();
}

// Draw background elements
function drawBackground() {
    // Draw clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    for (let i = 0; i < 5; i++) {
        const x = (distance * 0.5 + i * 200) % (canvas.width + 200) - 100;
        const y = 100 + i * 80;
        drawCloud(x, y);
    }
}

// Draw a cloud
function drawCloud(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.arc(x + 25, y - 10, 25, 0, Math.PI * 2);
    ctx.arc(x + 50, y, 30, 0, Math.PI * 2);
    ctx.fill();
}

// Draw airplane
function drawAirplane() {
    ctx.fillStyle = airplane.color;
    
    // Airplane body
    ctx.beginPath();
    ctx.moveTo(airplane.x, airplane.y + airplane.height/2);
    ctx.lineTo(airplane.x + airplane.width, airplane.y + airplane.height/2);
    ctx.lineTo(airplane.x + airplane.width - 20, airplane.y);
    ctx.lineTo(airplane.x + airplane.width - 10, airplane.y + airplane.height/2);
    ctx.lineTo(airplane.x + airplane.width - 20, airplane.y + airplane.height);
    ctx.closePath();
    ctx.fill();
    
    // Wings
    ctx.fillStyle = '#BDBDBD';
    ctx.fillRect(airplane.x + 20, airplane.y - 10, 40, 10);
    ctx.fillRect(airplane.x + 10, airplane.y + airplane.height, 20, 10);
    
    // Cockpit
    ctx.fillStyle = '#90CAF9';
    ctx.beginPath();
    ctx.arc(airplane.x + airplane.width - 15, airplane.y + airplane.height/2, 8, 0, Math.PI * 2);
    ctx.fill();
}

// Spawn a single random answer box
function spawnAnswerBox() {
    const currentQuestion = questions[currentQuestionIndex];
    const randomOptionIndex = Math.floor(Math.random() * currentQuestion.options.length);
    const randomOption = currentQuestion.options[randomOptionIndex];
    
    // Random position for the box
    const x = canvas.width;
    const y = Math.random() * (canvas.height - boxSize - 100) + 50;
    
    answerBoxes.push({
        x: x,
        y: y,
        option: randomOption,
        optionIndex: randomOptionIndex
    });
}

// Check collision between airplane and answer box
function checkCollision(airplane, box) {
    return airplane.x < box.x + boxSize &&
           airplane.x + airplane.width > box.x &&
           airplane.y < box.y + boxSize &&
           airplane.y + airplane.height > box.y;
}

// Handle answer selection when airplane hits a box
function handleAnswerSelection(box) {
    if (isAnswered) return;
    
    const currentQuestion = questions[currentQuestionIndex];
    const isCorrect = box.optionIndex === currentQuestion.correct;
    
    // Remove all boxes
    answerBoxes = [];
    
    // Show feedback
    showFeedback(isCorrect, box.option);
    
    // Update score if correct
    if (isCorrect) {
        score += 100;
        scoreValue.textContent = score;
        isAnswered = true;
        
        // Automatically move to next question after delay
        setTimeout(() => {
            nextQuestion();
        }, 1500);
    } else {
        // If wrong answer, continue spawning options
        isAnswered = false;
    }
}

// Show feedback message
function showFeedback(isCorrect, selectedOption) {
    feedback.textContent = isCorrect ? 
        `✓ Correct! ${selectedOption} is right!` : 
        `✗ Wrong! Try another option`;
    feedback.className = `feedback ${isCorrect ? 'correct' : 'incorrect'}`;
    feedback.style.display = 'block';
    
    setTimeout(() => {
        feedback.style.display = 'none';
    }, 1500);
}

// Handle keyboard input
function handleKeyDown(e) {
    if (!gameRunning) return;
    
    switch(e.key) {
        case 'ArrowUp':
            airplane.y = Math.max(0, airplane.y - airplane.speed);
            break;
        case 'ArrowDown':
            airplane.y = Math.min(canvas.height - airplane.height, airplane.y + airplane.speed);
            break;
        case 'ArrowLeft':
            airplane.x = Math.max(0, airplane.x - airplane.speed);
            break;
        case 'ArrowRight':
            airplane.x = Math.min(canvas.width - airplane.width, airplane.x + airplane.speed);
            break;
    }
}

// Load question
function loadQuestion() {
    const currentQuestion = questions[currentQuestionIndex];
    questionText.textContent = currentQuestion.question;
    questionNumber.textContent = currentQuestionIndex + 1;
    questionCount.textContent = `${currentQuestionIndex + 1}/${questions.length}`;
    
    // Clear answer boxes
    answerBoxes = [];
    
    // Reset state
    isAnswered = false;
    lastSpawnTime = Date.now();
    
    // Spawn initial options
    for (let i = 0; i < 3; i++) {
        setTimeout(() => spawnAnswerBox(), i * 500);
    }
}

// Move to next question
function nextQuestion() {
    currentQuestionIndex++;
    
    if (currentQuestionIndex < questions.length) {
        loadQuestion();
    } else {
        showResults();
    }
}

// Show results
// function showResults() {
//     gameRunning = false;
//     resultScreen.style.display = 'flex';
//     const percentage = Math.round((score / 500) * 100);
//     finalScore.textContent = `${percentage}%`;
    
//     if (percentage >= 80) {
//         resultMessage.textContent = "Outstanding! You're a master pilot and scholar!";
//     } else if (percentage >= 60) {
//         resultMessage.textContent = "Great job! You navigated well through the challenges!";
//     } else {
//         resultMessage.textContent = "Good effort! Practice makes perfect!";
//     }
// }

function showResults() {
    gameRunning = false;
    resultScreen.style.display = 'flex';

    const percentage = Math.round((score / 500) * 100);
    finalScore.textContent = `${percentage}%`;

    if (percentage >= 80) {
        resultMessage.textContent = "Outstanding! You're a master pilot and scholar!";
    } else if (percentage >= 60) {
        resultMessage.textContent = "Great job! You navigated well through the challenges!";
    } else {
        resultMessage.textContent = "Good effort! Practice makes perfect!";
    }

    saveGameToDB(percentage);
}

async function saveGameToDB(percentage) {
  const username = localStorage.getItem("username");
  if (!username) return;

  fetch("/api/save-play", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      gameName: "airplane-game",
      score,
      percentage
    })
  })
  .then(res => res.json())
  .then(data => {
    console.log("Game saved:", data);
    const leaderboard = document.getElementById("leaderboard");
    if (leaderboard && leaderboard.reloadLeaderboard) leaderboard.reloadLeaderboard();
  })
  .catch(err => console.log("Error saving game:", err));
}


// Restart game
function restartGame() {
    score = 0;
    distance = 0;
    currentQuestionIndex = 0;
    answerBoxes = [];
    airplane.x = 100;
    airplane.y = 300;
    
    scoreValue.textContent = score;
    distanceValue.textContent = Math.floor(distance);
    
    resultScreen.style.display = 'none';
    
    loadQuestion();
    startGame();
}

// Initialize the game when page loads
window.addEventListener('load', init);
