// Cortejo Nazareno - juego tipo Snake en JavaScript
// Tema: Semana Santa de Sevilla. Cada segmento es un nazareno; la 'comida' son iglesias.
// Estructura: clases y funciones separadas (lógica, render y controles)

class Point {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
}

class Snake {
  constructor(initialPositions, direction) {
    // positions: array of Point, head at index 0
    this.segments = initialPositions.slice();
    this.direction = direction; // {x: 1|0|-1, y: 1|0|-1}
    this.nextDirection = { ...direction };
  }

  // Cambia la dirección si no es opuesta a la actual
  setDirection(dir) {
    if (dir.x === -this.direction.x && dir.y === -this.direction.y) return;
    this.nextDirection = { ...dir };
  }

  move(grow = false) {
    this.direction = { ...this.nextDirection };
    const head = this.segments[0];
    const newHead = new Point(head.x + this.direction.x, head.y + this.direction.y);
    this.segments.unshift(newHead);
    if (!grow) this.segments.pop();
  }

  head() { return this.segments[0]; }

  // Comprueba colisión con sí misma (excluyendo la cabeza)
  checkSelfCollision() {
    const head = this.head();
    for (let i = 1; i < this.segments.length; i++) {
      if (this.segments[i].x === head.x && this.segments[i].y === head.y) return true;
    }
    return false;
  }
}

class Food {
  constructor(pos) { this.pos = pos; }
}

class SnakeGame {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // Grid configuration
    this.cellSize = options.cellSize || 20;
    this.cols = Math.floor(canvas.width / this.cellSize);
    this.rows = Math.floor(canvas.height / this.cellSize);

    // Game state
    this.snake = null;
    this.food = null;
    this.score = 0;
    this.baseInterval = 140; // ms between moves (lower = faster)
    this.interval = this.baseInterval;
    this.timerId = null;
    this.running = false;

    // Sound (Web Audio)
    this.audioCtx = null;

    // Bindings
    this._keyHandler = this._keyHandler.bind(this);
  }

  init() {
    // Initialize audio context lazily on first user interaction
    this._resetState();
    window.addEventListener('keydown', this._keyHandler);
    // Draw initial frame so food is visible before starting
    try { this.draw(); } catch (e) {}
  }

  _resetState() {
    const midX = Math.floor(this.cols / 2);
    const midY = Math.floor(this.rows / 2);
    const initial = [new Point(midX, midY), new Point(midX - 1, midY), new Point(midX - 2, midY)];
    this.snake = new Snake(initial, { x: 1, y: 0 });
    this.placeFood();
    this.score = 0;
  // Flag to avoid saving the same score multiple times per round
  this._savedThisRound = false;
    this.interval = this.baseInterval;
    this.running = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  start() {
    if (!this.audioCtx) {
      try { this.audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ this.audioCtx = null; }
    }
    this.running = true;
    this._setTimer();
    this.draw();
  }

  _setTimer() {
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => this._tick(), this.interval);
  }

  stop() {
    this.running = false;
    if (this.timerId) { clearInterval(this.timerId); this.timerId = null; }
  }

  restart() {
    this._resetState();
    this.start();
  }

  placeFood() {
    // Escoge una posición aleatoria que no coincida con la serpiente
    while (true) {
      const x = Math.floor(Math.random() * this.cols);
      const y = Math.floor(Math.random() * this.rows);
      let conflict = false;
      for (const s of this.snake.segments) {
        if (s.x === x && s.y === y) { conflict = true; break; }
      }
      if (!conflict) { this.food = new Food(new Point(x, y)); break; }
    }
    // Debug: log where food was placed
    try { console.log('[SnakeGame] placeFood at', this.food.pos.x, this.food.pos.y); } catch(e){}
  }

  _tick() {
    // Move snake and handle game rules
    const willGrow = (this.food && (this.snake.head().x + this.snake.nextDirection.x) === this.food.pos.x
                      && (this.snake.head().y + this.snake.nextDirection.y) === this.food.pos.y);
    this.snake.move(willGrow);

    const head = this.snake.head();
    // Check collisions with walls
    if (head.x < 0 || head.x >= this.cols || head.y < 0 || head.y >= this.rows) {
      this._die(); return;
    }
    // Check self collision
    if (this.snake.checkSelfCollision()) { this._die(); return; }

    if (willGrow) {
      this.score += 1;
      this._playEatSound();
      this.placeFood();
      // Increase speed slightly every time (progressive speed)
      this.interval = Math.max(40, Math.floor(this.baseInterval * Math.pow(0.95, this.score)));
      this._setTimer();
      updateScoreDisplay(this.score);
    }

    this.draw();
  }

  _die() {
    this.stop();
    this._playDieSound();
    // Avoid double-saving
    if (this._savedThisRound) {
      showGameOver(this.score);
      return;
    }
    this._savedThisRound = true;
    // If user is authenticated, attempt to save score
    try {
      if (window.firebase && firebase.auth && firebase.auth().currentUser) {
        const user = firebase.auth().currentUser;
        // call saveScore if available
        if (typeof saveScore === 'function') {
          saveScore(user, this.score)
            .then(() => {
              try { document.getElementById('save-score-btn').disabled = true; } catch(e){}
            })
            .catch(e => console.error(e));
        }
      } else {
        // No user: if local mode, save locally via saveScore if available
        if (typeof saveScore === 'function') {
          saveScore(null, this.score);
        }
      }
    } catch (e) { console.warn('No se pudo guardar puntuación automáticamente', e); }
    // disable manual save UI
    try { document.getElementById('save-score-btn').disabled = true; } catch(e){}
    showGameOver(this.score);
  }

  draw() {
    const ctx = this.ctx;
    // Clear
    ctx.fillStyle = '#0b0b0b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw food
    if (this.food) {
      // Draw a simple church icon
      this._drawChurch(this.food.pos.x, this.food.pos.y);
      // Draw a bright halo so the church is visible on any display
      try {
        const cx = this.food.pos.x * this.cellSize + this.cellSize / 2;
        const cy = this.food.pos.y * this.cellSize + this.cellSize / 2;
        const r = Math.max(6, this.cellSize * 0.45);
        const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 1.6);
        g.addColorStop(0, 'rgba(255,238,153,0.9)');
        g.addColorStop(0.4, 'rgba(255,238,153,0.35)');
        g.addColorStop(1, 'rgba(255,238,153,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // outline cell
        ctx.strokeStyle = 'rgba(255,238,153,0.6)';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.food.pos.x * this.cellSize + 1, this.food.pos.y * this.cellSize + 1, this.cellSize - 2, this.cellSize - 2);
          // Draw a clear text marker for debugging/visibility
          ctx.save();
          ctx.fillStyle = 'rgba(40,10,10,0.95)';
          ctx.font = `${Math.floor(this.cellSize * 0.5)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tx = this.food.pos.x * this.cellSize + this.cellSize / 2;
          const ty = this.food.pos.y * this.cellSize + this.cellSize / 2;
          ctx.fillText('IG', tx, ty + 1);
          ctx.restore();
      } catch (e) { /* ignore drawing fallback errors */ }
    }

    // Draw snake
    for (let i = 0; i < this.snake.segments.length; i++) {
      const s = this.snake.segments[i];
      // First segment is the capataz (head), others are nazarenos
      if (i === 0) this._drawNazareno(s.x, s.y, true);
      else this._drawNazareno(s.x, s.y, false, i);
    }

    // Optional grid (light)
    // drawGrid(ctx, this.cols, this.rows, this.cellSize);

    // Debug overlay: show food coordinates for visibility/testing
    if (this.food) {
      try {
        ctx.save();
        ctx.fillStyle = 'rgba(230,230,200,0.9)';
        ctx.font = '12px sans-serif';
        ctx.fillText(`Iglesia: ${this.food.pos.x},${this.food.pos.y}`, 8, 14);
        ctx.restore();
      } catch (e) { /* ignore */ }
    }
  }

  _drawCell(col, row) {
    this.ctx.fillRect(col * this.cellSize + 1, row * this.cellSize + 1, this.cellSize - 2, this.cellSize - 2);
  }

  // Dibuja un nazareno estilizado: capirote y túnica
  _drawNazareno(col, row, isHead = false, index = 0) {
    const ctx = this.ctx;
    const x = col * this.cellSize;
    const y = row * this.cellSize;
    const w = this.cellSize;
    const h = this.cellSize;

    // Tunic color palette (typical colors)
    const robes = ['#5b2c6f', '#2c3e50', '#ffffff', '#a93226'];
    const color = robes[index % robes.length];

    // Draw body (tunic)
    // Draw tunic with slight rounded corners
    ctx.fillStyle = color;
    roundRect(ctx, x + 2, y + Math.floor(h * 0.45), w - 4, Math.floor(h * 0.45) - 2, 3, true, false);

    // Draw hood / capirote (tall cone)
    const grad = ctx.createLinearGradient(x, y, x, y + h * 0.5);
    if (isHead) {
      grad.addColorStop(0, '#f6d55c');
      grad.addColorStop(1, '#f4d03f');
    } else {
      grad.addColorStop(0, '#e9d6a6');
      grad.addColorStop(1, '#d8c6a0');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 3);
    ctx.lineTo(x + w - 4, y + Math.floor(h * 0.45));
    ctx.lineTo(x + 4, y + Math.floor(h * 0.45));
    ctx.closePath();
    ctx.fill();

    // Face (small dark area) under hood
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    const faceW = Math.floor(w * 0.28);
    const faceH = Math.floor(h * 0.12);
    ctx.fillRect(x + Math.floor((w - faceW) / 2), y + Math.floor(h * 0.28), faceW, faceH);

    // Optional farol / cirio on alternating segments
    if (index % 2 === 0) {
      // lantern base
      const lx = x + w - Math.floor(w * 0.28);
      const ly = y + Math.floor(h * 0.55);
      ctx.fillStyle = '#3b2f2f';
      roundRect(ctx, lx, ly, Math.floor(w * 0.16), Math.floor(h * 0.25), 2, true, false);
      // light
      const cx = lx + Math.floor((w * 0.16) / 2);
      const cy = ly + Math.floor(h * 0.12);
      const rad = Math.max(2, Math.floor(w * 0.08));
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, rad * 3);
      glow.addColorStop(0, 'rgba(254,231,176,0.95)');
      glow.addColorStop(0.6, 'rgba(254,231,176,0.4)');
      glow.addColorStop(1, 'rgba(254,231,176,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, rad * 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Dibuja una iglesia simple con campanario
  _drawChurch(col, row) {
    const ctx = this.ctx;
    const x = col * this.cellSize;
    const y = row * this.cellSize;
    const w = this.cellSize;
    const h = this.cellSize;
    // clearer church: nave, tower, arched door and windows
    const pad = 2;
    const baseW = w - pad * 2;
    const baseH = Math.floor(h * 0.5);
    const baseX = x + pad;
    const baseY = y + Math.floor(h * 0.38);

    // nave base
    ctx.fillStyle = '#efe6d8';
    roundRect(ctx, baseX, baseY, baseW, baseH, 3, true, true);
    ctx.strokeStyle = 'rgba(90,60,40,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // tower on the left
    const towerW = Math.floor(baseW * 0.28);
    const towerH = Math.floor(baseH * 1.1);
    const towerX = baseX + 2;
    const towerY = baseY - Math.floor(baseH * 0.38);
    ctx.fillStyle = '#d6c9b8';
    roundRect(ctx, towerX, towerY, towerW, towerH, 2, true, true);

    // bell arch (tower)
    ctx.fillStyle = '#7b5e57';
    const bw = Math.max(3, Math.floor(towerW * 0.4));
    ctx.fillRect(towerX + Math.floor((towerW - bw) / 2), towerY + 6, bw, 4);

    // door (arched) in nave
    const doorW = Math.floor(baseW * 0.26);
    const doorH = Math.floor(baseH * 0.5);
    const dx = baseX + Math.floor((baseW - doorW) / 2);
    const dy = baseY + baseH - doorH - 2;
    ctx.fillStyle = '#6b4a3a';
    ctx.beginPath();
    ctx.moveTo(dx, dy + doorH);
    ctx.arcTo(dx, dy, dx + doorW / 2, dy, doorW / 2);
    ctx.arcTo(dx + doorW, dy, dx + doorW, dy + doorH, doorW / 2);
    ctx.lineTo(dx + doorW, dy + doorH);
    ctx.closePath();
    ctx.fill();

    // windows in nave
    ctx.fillStyle = '#cfc1af';
    const winW = Math.max(2, Math.floor(baseW * 0.12));
    const winH = Math.max(3, Math.floor(baseH * 0.18));
    ctx.fillRect(baseX + Math.floor(baseW * 0.18), baseY + Math.floor(baseH * 0.18), winW, winH);
    ctx.fillRect(baseX + Math.floor(baseW * 0.68), baseY + Math.floor(baseH * 0.18), winW, winH);

    // roof triangle
    ctx.fillStyle = '#a9745a';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, baseY - 4);
    ctx.lineTo(baseX + baseW - 2, baseY + 2);
    ctx.lineTo(baseX + 2, baseY + 2);
    ctx.closePath();
    ctx.fill();

    // cross on top of roof
    ctx.fillStyle = '#f8f1e7';
    ctx.fillRect(x + Math.floor(w / 2) - 1, baseY - 12, 2, 8);
    ctx.fillRect(x + Math.floor(w / 2) - 4, baseY - 8, 9, 2);
  }

  _keyHandler(e) {
    const key = e.key;
    let mapping = null;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') mapping = { x: 0, y: -1 };
    else if (key === 'ArrowDown' || key === 's' || key === 'S') mapping = { x: 0, y: 1 };
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') mapping = { x: -1, y: 0 };
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') mapping = { x: 1, y: 0 };
    else if (key === 'r' || key === 'R') {
      hideGameOver(); this.restart(); return;
    }

    if (mapping) {
      // Ensure audio context is resumed on first user input (required by browsers)
      if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
      this.snake.setDirection(mapping);
      // Start the game on first control if not running
      if (!this.running) { this.start(); }
    }
  }

  _playBeep(frequency = 440, duration = 0.08, type = 'sine', gain = 0.05) {
    if (!this.audioCtx) return;
    try {
      const o = this.audioCtx.createOscillator();
      const g = this.audioCtx.createGain();
      o.type = type; o.frequency.value = frequency;
      g.gain.value = gain;
      o.connect(g); g.connect(this.audioCtx.destination);
      o.start();
      o.stop(this.audioCtx.currentTime + duration);
    } catch (e) { /* ignore audio errors */ }
  }

  _playEatSound() { this._playBeep(880, 0.06, 'triangle', 0.06); }
  _playDieSound() { this._playBeep(120, 0.25, 'sawtooth', 0.12); }
}

// --- Helper UI functions and wiring ---
const canvas = document.getElementById('game-canvas');
const scoreEl = document.getElementById('score');
const restartBtn = document.getElementById('restart-btn');
const overlay = document.getElementById('overlay');
const finalScoreEl = document.getElementById('final-score');
const overlayRestart = document.getElementById('overlay-restart');

let game = new SnakeGame(canvas);

function updateScoreDisplay(score) {
  scoreEl.textContent = `Iglesias visitadas: ${score}`;
}

function showGameOver(score) {
  finalScoreEl.textContent = `Iglesias visitadas: ${score}`;
  overlay.classList.remove('hidden');
  // Update leaderboard when game ends
  try { updateLeaderboard(10); } catch (e) { console.warn('No se pudo actualizar leaderboard', e); }
}

function hideGameOver() {
  overlay.classList.add('hidden');
}

// Wire UI
restartBtn.addEventListener('click', () => { hideGameOver(); game.restart(); updateScoreDisplay(0); });
overlayRestart.addEventListener('click', () => { hideGameOver(); game.restart(); updateScoreDisplay(0); });
// Ensure save button is enabled on restart
function enableSaveButton() {
  try { const btn = document.getElementById('save-score-btn'); if (btn) btn.disabled = false; } catch(e){}
}
restartBtn.addEventListener('click', enableSaveButton);
overlayRestart.addEventListener('click', enableSaveButton);

// Add manual save button in overlay (create it dynamically)
const saveScoreBtn = document.createElement('button');
saveScoreBtn.textContent = 'Guardar puntuación';
saveScoreBtn.id = 'save-score-btn';
saveScoreBtn.style.marginLeft = '8px';
document.getElementById('overlay-content').appendChild(saveScoreBtn);
saveScoreBtn.addEventListener('click', async () => {
  try {
    if (window.firebase && firebase.auth && firebase.auth().currentUser) {
      const user = firebase.auth().currentUser;
      await saveScore(user, game.score);
      alert('Puntuación guardada.');
      try { updateLeaderboard(10); } catch (e) { /* ignore */ }
    } else {
      alert('Inicia sesión para guardar la puntuación.');
    }
  } catch (e) { console.error(e); alert('Error guardando puntuación'); }
});

// Update leaderboard UI by calling getTopScores (from auth.js)
async function updateLeaderboard(limit = 10) {
  try {
    if (typeof getTopScores !== 'function') return;
    const top = await getTopScores(limit);
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    list.innerHTML = '';
    if (!top || top.length === 0) { list.innerHTML = '<li>Sin puntuaciones</li>'; return; }
    top.forEach(r => {
      const li = document.createElement('li');
      const nameSpan = document.createElement('span');
      nameSpan.textContent = r.name || 'Anónimo';
      const scoreSpan = document.createElement('strong');
      scoreSpan.textContent = r.score;
      // highlight current user's score
      try {
        if (window.firebase && firebase.auth && firebase.auth().currentUser && r.uid === firebase.auth().currentUser.uid) {
          li.style.background = 'rgba(244,208,63,0.06)';
          nameSpan.style.color = '#f4d03f';
          scoreSpan.style.color = '#f4d03f';
        }
      } catch (e) {}
      li.appendChild(nameSpan);
      li.appendChild(scoreSpan);
      list.appendChild(li);
    });
  } catch (e) {
    console.error('Error actualizando leaderboard', e);
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    // If it's a permission error, show actionable instructions
    if (e && e.code && (e.code === 'permission-denied' || e.message && e.message.toLowerCase().includes('permission'))) {
      list.innerHTML = '';
      const li = document.createElement('li');
      li.innerHTML = `Permisos insuficientes para leer el ranking. Abre Firestore Console y aplica estas reglas mínimas (Firestone Rules):<pre style="color:#f8f1e7;background:#2b2b2b;padding:8px;border-radius:6px">rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /scores/{docId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update, delete: if false;
    }
  }
}
</pre>`;
      list.appendChild(li);
    } else {
      list.innerHTML = '<li>Error al cargar ranking</li>';
      // If Firestore is not initialized, hint the user
      if (typeof firebase === 'undefined' || !firebase.firestore) {
        const hint = document.createElement('li');
        hint.innerHTML = 'Firestore no inicializado. Verifica que los scripts de Firebase están incluidos y que `firebaseConfig` es correcto en auth.js.';
        list.appendChild(hint);
      }
    }
  }
}


// Initialize game and UI
game.init();
updateScoreDisplay(0);

// Start game automatically if user clicks canvas (to create audio context on some browsers)
canvas.addEventListener('click', () => { if (!game.running) game.start(); });

// Load leaderboard on page load (best-effort)
try { document.getElementById('refresh-leaderboard').click(); } catch (e) {}

// Show leaderboard mode if available
function showLeaderboardMode() {
  try {
    const mode = window.LEADERBOARD_MODE || 'unknown';
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    const el = document.createElement('li');
    el.style.fontSize = '0.85rem'; el.style.color = '#c8bdaf';
    el.textContent = `Modo ranking: ${mode}`;
    list.insertBefore(el, list.firstChild);
  } catch (e) {}
}
setTimeout(showLeaderboardMode, 600);

// Utility: optional grid drawing (unused by default)
function drawGrid(ctx, cols, rows, size) {
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath(); ctx.moveTo(c*size,0); ctx.lineTo(c*size, rows*size); ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath(); ctx.moveTo(0,r*size); ctx.lineTo(cols*size, r*size); ctx.stroke();
  }
}

// Helper: draw rounded rectangle
function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
  if (typeof stroke === 'undefined') stroke = true;
  if (typeof radius === 'undefined') radius = 5;
  if (typeof radius === 'number') radius = {tl: radius, tr: radius, br: radius, bl: radius};
  ctx.beginPath();
  ctx.moveTo(x + radius.tl, y);
  ctx.lineTo(x + width - radius.tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius.tr);
  ctx.lineTo(x + width, y + height - radius.br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius.br, y + height);
  ctx.lineTo(x + radius.bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius.bl);
  ctx.lineTo(x, y + radius.tl);
  ctx.quadraticCurveTo(x, y, x + radius.tl, y);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

/*
Notas:
- Abre `index.html` en un navegador moderno para jugar.
- Controles: flechas o WASD. Presiona R para reiniciar.
- El sonido usa WebAudio; algunos navegadores requieren interacción del usuario antes de permitir reproducción.
*/
