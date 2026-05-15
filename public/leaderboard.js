const GAME_LABELS = {
  "airplane-game": "Airplane",
  "shooter-game": "Gun Shooter",
  "bubble-game": "Bubble Pop Quiz",
  "word-builder-game": "Word Builder",
  "coding-race-game": "Coding Race",
  "stack-surge": "Stack Surge",
  "algo-archer": "Algo Archer",
  "gate-master": "Gate Master"
};

function createLeaderboard(containerId, defaultGameName, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const gameNames = Object.keys(GAME_LABELS);
  const selectedGame = GAME_LABELS[defaultGameName] ? defaultGameName : gameNames[0];

  container.classList.add("leaderboard-panel");
  if (options.compact) container.classList.add("compact");

  container.innerHTML = `
    <div class="leaderboard-header">
      <div class="leaderboard-title">Leaderboard</div>
      <select class="leaderboard-select" aria-label="Select game leaderboard">
        ${gameNames.map(gameName => `
          <option value="${gameName}" ${gameName === selectedGame ? "selected" : ""}>
            ${GAME_LABELS[gameName]}
          </option>
        `).join("")}
      </select>
    </div>
    <div class="leaderboard-body">
      <div class="leaderboard-empty">Loading rankings...</div>
    </div>
  `;

  const select = container.querySelector(".leaderboard-select");
  const body = container.querySelector(".leaderboard-body");

  async function loadLeaderboard(gameName) {
    body.innerHTML = '<div class="leaderboard-empty">Loading rankings...</div>';

    try {
      const res = await fetch(`/api/leaderboard/${encodeURIComponent(gameName)}`);
      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || "Leaderboard was not loaded");
      }

      renderLeaderboard(data.leaderboard || []);
    } catch (err) {
      body.innerHTML = `<div class="leaderboard-empty">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderLeaderboard(entries) {
    if (!entries.length) {
      body.innerHTML = '<div class="leaderboard-empty">No scores yet. Play this game to set the first rank.</div>';
      return;
    }

    body.innerHTML = `
      <table class="leaderboard-table">
        <thead>
          <tr>
            <th class="leaderboard-rank">Rank</th>
            <th>Player</th>
            <th class="leaderboard-score">Score</th>
            <th class="leaderboard-percent">Percent</th>
          </tr>
        </thead>
        <tbody>
          ${entries.map(entry => `
            <tr>
              <td class="leaderboard-rank">#${entry.rank}</td>
              <td>${escapeHtml(entry.username || "Player")}</td>
              <td class="leaderboard-score">${entry.score}</td>
              <td class="leaderboard-percent">${entry.percentage}%</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }

  container.reloadLeaderboard = () => loadLeaderboard(select.value);
  select.addEventListener("change", container.reloadLeaderboard);
  loadLeaderboard(selectedGame);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
