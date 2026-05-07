document.addEventListener('DOMContentLoaded', () => {
  const airplane = document.getElementById('airplane-card');
  const shooter = document.getElementById('shooter-card');
  const bubble  = document.getElementById('bubble-card');
  const typing  = document.getElementById('word-builder-card');
  const puzzle  = document.getElementById('race-card');

  if (airplane) {
    airplane.addEventListener('click', () => {
      window.location.href = 'airplane-game/index.html';
    });
  }

  if (shooter) {
    shooter.addEventListener('click', () => {
      window.location.href = 'gun-shooter-game/index.html';
    });
  }

  if (bubble) {
    bubble.addEventListener('click', () => {
      window.location.href = 'bubble-game/index.html';
    });
  }

  if (typing) {
    typing.addEventListener('click', () => {
      window.location.href = 'word-builder-game/index.html';
    });
  }

  if (puzzle) {
    puzzle.addEventListener('click', () => {
      window.location.href = 'coding-typing-race-game/index.html';
    });
  }
});
