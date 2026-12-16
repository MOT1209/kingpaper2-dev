import { CONFIG } from './core/config.js';
import { world, updatePlayer, checkHeadOn, capture, spawnPlayer, findSpawnPoint } from './core/rules.js';
import { Player } from './core/Player.js';
import { getInputManager, getInputDirection, isCapturePressed } from './input/Input.js';
import { BotAIManager } from './ai/BotAI.js';
import { SkinManager } from './ui/skins.js';
import { drawPlayerBody, drawPlayerEyes, drawTrail, updateSkinTime } from './render/skins.js';
import { Sfx } from './audio/Sfx.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hud = document.getElementById('hud');
const gameover = document.getElementById('gameover');

// ───────────── Canvas & camera ─────────────
let dpr = 1, viewW = 0, viewH = 0;
const camera = { x: CONFIG.MAP_W / 2, y: CONFIG.MAP_H / 2, scale: CONFIG.CELL_PX };

function resizeCanvas() {
  dpr = window.devicePixelRatio || 1;
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = viewW + 'px';
  canvas.style.height = viewH + 'px';
  // show about VIEW_CELLS cells across the shorter side of the screen
  camera.scale = Math.max(6, Math.min(viewW, viewH) / CONFIG.VIEW_CELLS);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Initialize Input Manager (creates touch joystick + capture button)
getInputManager();

// Initialize audio on first user interaction
['click', 'keydown', 'touchstart'].forEach(evt => {
  window.addEventListener(evt, () => Sfx.init(), { once: true, passive: true });
});

let backgroundMusic = null;
function startBackgroundMusic() {
  if (!backgroundMusic) backgroundMusic = Sfx.music();
}

// ───────────── Players ─────────────
// One shared map: the rules (World) and the game use the same players.
const players = world.players;
players.clear();

const human = new Player(1, 'أنت', SkinManager.getEquippedSkinData().body.color || CONFIG.COLORS[0]);
players.set(1, human);

const botCount = CONFIG.BOT_COUNT;
for (let i = 0; i < botCount; i++) {
  const bot = new Player(i + 2, `Bot ${String.fromCharCode(65 + i)}`, CONFIG.COLORS[(i + 1) % CONFIG.COLORS.length]);
  bot.isBot = true;
  players.set(bot.id, bot);
}

const botAIManager = new BotAIManager(players);
botAIManager.init();
for (const ai of botAIManager.bots.values()) {
  ai.onRespawn = () => Sfx.respawn();
}

/** Place everyone: player in the middle, bots on a wide ring around them. */
function spawnAll() {
  world.reset();
  spawnPlayer(human, CONFIG.MAP_W / 2, CONFIG.MAP_H / 2);
  human.angle = human.targetAngle = -Math.PI / 2;
  const ring = Math.min(CONFIG.MAP_W, CONFIG.MAP_H) * 0.33;
  for (let i = 0; i < botCount; i++) {
    const bot = players.get(i + 2);
    const a = (i / botCount) * Math.PI * 2 + 0.3;
    spawnPlayer(bot, CONFIG.MAP_W / 2 + Math.cos(a) * ring, CONFIG.MAP_H / 2 + Math.sin(a) * ring);
    bot.angle = bot.targetAngle = a + Math.PI; // face the middle
    bot.kills = 0;
    const ai = botAIManager.getBotAI(bot.id);
    if (ai) { ai.cancelRespawn(); ai.resetState(); }
  }
  human.kills = 0;
  camera.x = human.x;
  camera.y = human.y;
}

// ───────────── Game state ─────────────
let state = 'playing';
let lastTime = 0;
let gameStartTime = performance.now();
let coinsEarnedThisGame = 0;
let killsThisGame = 0;
let initialArea = 0;
let wasHome = true;
let showAIDebug = false;

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyI') showAIDebug = !showAIDebug;
  if (e.code === 'KeyM') Sfx.setMuted(!Sfx.isMuted());
});

// ───────────── Rule events ─────────────
world.onKill = (victim, killer, reason) => {
  if (victim === human) {
    Sfx.death();
    return;
  }
  if (killer === human) {
    killsThisGame++;
    SkinManager.addCoins(50); // 50 coins per kill
    coinsEarnedThisGame += 50;
    Sfx.kill();
  } else if (reason === 'cut') {
    Sfx.cut();
  }
};

world.onCapture = (p, gained) => {
  if (p !== human || gained <= 0) return;
  Sfx.capture();
  const coins = Math.floor(gained / 10); // 1 coin per 10 captured cells
  if (coins > 0) {
    SkinManager.addCoins(coins);
    coinsEarnedThisGame += coins;
    Sfx.coin();
  }
};

// ───────────── Input ─────────────
function handleInput() {
  const dir = getInputDirection();
  if (dir.x !== 0 || dir.y !== 0) human.targetAngle = Math.atan2(dir.y, dir.x);

  if (isCapturePressed()) {
    const idx = Math.floor(human.y) * CONFIG.MAP_W + Math.floor(human.x);
    if (world.owner[idx] === human.id) capture(human);
  }
}

// ───────────── Game over / restart ─────────────
function showGameOver(won) {
  if (state === 'gameover') return;
  state = 'gameover';

  if (backgroundMusic) {
    backgroundMusic.stop();
    backgroundMusic = null;
  }

  const gameTime = (performance.now() - gameStartTime) / 1000;
  const finalArea = human.area;
  const bestArea = Math.max(finalArea, peakArea);
  const areaGained = Math.max(0, bestArea - initialArea);

  SkinManager.updateStats({
    area: areaGained,
    kills: killsThisGame,
    games: 1,
    wins: won ? 1 : 0,
    time: gameTime,
    deaths: won ? 0 : 1
  });

  // rank by best land reached (the human's land is gone after dying)
  const ranking = [...players.values()]
    .map(p => ({ id: p.id, area: p === human ? bestArea : p.area }))
    .sort((a, b) => b.area - a.area);
  const rank = ranking.findIndex(r => r.id === human.id) + 1;
  const bestPercent = (bestArea / (CONFIG.MAP_W * CONFIG.MAP_H)) * 100;

  gameover.innerHTML = `
    <div class="gameover-content">
      <h2>${won ? '🏆 انتصار!' : '💀 انتهت اللعبة'}</h2>
      <p class="rank">المركز: ${rank} من ${players.size}</p>
      <div class="stats">
        <div class="stat"><span class="label">أكبر منطقة</span><span class="value">${bestArea} خلية (${bestPercent.toFixed(1)}%)</span></div>
        <div class="stat"><span class="label">مكتسب</span><span class="value">+${areaGained}</span></div>
        <div class="stat"><span class="label">قتل</span><span class="value">${killsThisGame}</span></div>
        <div class="stat"><span class="label">الوقت</span><span class="value">${gameTime.toFixed(1)}ث</span></div>
        <div class="stat coins"><span class="label">عملات</span><span class="value">+${coinsEarnedThisGame} 💰</span></div>
      </div>
      <button id="restart-btn" class="btn-primary">🔄 لعب مرة أخرى</button>
    </div>
  `;
  gameover.style.display = 'flex';

  document.getElementById('restart-btn').addEventListener('click', () => {
    Sfx.click();
    restartGame();
  });
}

let peakArea = 0;

function restartGame() {
  gameover.style.display = 'none';
  state = 'playing';
  lastTime = 0;
  gameStartTime = performance.now();
  coinsEarnedThisGame = 0;
  killsThisGame = 0;
  wasHome = true;

  human.color = SkinManager.getEquippedSkinData().body.color || CONFIG.COLORS[0];
  spawnAll();
  initialArea = peakArea = human.area;
  startBackgroundMusic();
}

// ───────────── Drawing ─────────────
const rgbaCache = new Map();
function withAlpha(color, alpha) {
  const key = color + alpha;
  let v = rgbaCache.get(key);
  if (v) return v;
  const m = /^#([0-9a-f]{6})$/i.exec(color || '');
  if (m) {
    const n = parseInt(m[1], 16);
    v = `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
  } else {
    v = `rgba(59,130,246,${alpha})`;
  }
  rgbaCache.set(key, v);
  return v;
}

function draw() {
  const s = camera.scale;
  const W = CONFIG.MAP_W, H = CONFIG.MAP_H;
  const skinData = SkinManager.getEquippedSkinData();
  // renderers expect pixel coordinates at CELL_PX per cell
  const px = CONFIG.CELL_PX;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0f0f1e';
  ctx.fillRect(0, 0, viewW, viewH);

  // world transform: 1 unit = 1 cell
  const ox = viewW / 2 - camera.x * s;
  const oy = viewH / 2 - camera.y * s;
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);

  // map background + border
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, W, H);

  // visible cell range
  const cx0 = Math.max(0, Math.floor(-ox / s));
  const cy0 = Math.max(0, Math.floor(-oy / s));
  const cx1 = Math.min(W - 1, Math.ceil((viewW - ox) / s));
  const cy1 = Math.min(H - 1, Math.ceil((viewH - oy) / s));

  // subtle grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1 / s;
  ctx.beginPath();
  for (let x = cx0; x <= cx1 + 1; x += 4) { ctx.moveTo(x, cy0); ctx.lineTo(x, cy1 + 1); }
  for (let y = cy0; y <= cy1 + 1; y += 4) { ctx.moveTo(cx0, y); ctx.lineTo(cx1 + 1, y); }
  ctx.stroke();

  // owned cells (merged into horizontal runs to draw fewer rects)
  for (let y = cy0; y <= cy1; y++) {
    let x = cx0;
    while (x <= cx1) {
      const pid = world.owner[y * W + x];
      if (!pid) { x++; continue; }
      let end = x + 1;
      while (end <= cx1 && world.owner[y * W + end] === pid) end++;
      const pl = players.get(pid);
      if (pl) {
        ctx.fillStyle = withAlpha(pl.color, pl === human ? 0.55 : 0.4);
        ctx.fillRect(x, y, end - x + 0.02, 1.02);
      }
      x = end;
    }
  }

  ctx.strokeStyle = 'rgba(255,80,80,0.8)';
  ctx.lineWidth = 3 / s;
  ctx.strokeRect(0, 0, W, H);

  // trails & players are drawn in CELL_PX pixel space
  const k = s / px;
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);

  for (const p of players.values()) {
    if (!p.alive || p.trailPoints.length < 1) continue;
    const pts = [...p.trailPoints, { x: p.x, y: p.y }];
    if (p === human) {
      drawTrail(ctx, pts.map(q => ({ x: q.x * px, y: q.y * px })), p.color, skinData);
    } else {
      ctx.strokeStyle = withAlpha(p.color, 0.9);
      ctx.lineWidth = px * 0.35;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x * px, pts[0].y * px);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * px, pts[i].y * px);
      ctx.stroke();
    }
  }

  for (const p of players.values()) {
    if (!p.alive) continue;
    const x = p.x * px;
    const y = p.y * px;
    const radius = px * 0.55;

    if (p === human) {
      drawPlayerBody(ctx, x, y, radius, p.angle, skinData);
      drawPlayerEyes(ctx, x, y, radius, p.angle, skinData);
    } else {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // eyes looking where the bot goes
      const ex = Math.cos(p.angle), ey = Math.sin(p.angle);
      const nx = -ey, ny = ex;
      for (const side of [-1, 1]) {
        const bx = x + ex * radius * 0.35 + nx * side * radius * 0.35;
        const by = y + ey * radius * 0.35 + ny * side * radius * 0.35;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(bx, by, radius * 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(bx + ex * radius * 0.08, by + ey * radius * 0.08, radius * 0.11, 0, Math.PI * 2); ctx.fill();
      }
    }

    // name tag
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `600 ${Math.round(px * 0.75)}px Cairo, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(p.name, x, y - radius - 4);

    if (showAIDebug && p.isBot) {
      const ai = botAIManager.getBotAI(p.id);
      if (ai) {
        ctx.fillStyle = '#ff0';
        ctx.font = '10px monospace';
        ctx.fillText(ai.state, x, y + radius + 12);
        if (ai.targetCell) {
          ctx.strokeStyle = '#ffff00';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(ai.targetCell.x * px, ai.targetCell.y * px);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function updateHud() {
  const top = [...players.values()]
    .filter(p => p.alive)
    .sort((a, b) => b.area - a.area)
    .slice(0, 5)
    .map((p, i) => `${i + 1}. ${p.name} ${world.percent(p).toFixed(1)}%`)
    .join('  ·  ');
  hud.textContent = `👑 ${world.percent(human).toFixed(1)}% (الهدف ${CONFIG.WIN_PERCENT}%)  |  ${top}  |  💰 ${SkinManager.getCoins()}`;
}

// ───────────── Main loop ─────────────
let hudTimer = 0;

function gameLoop(now) {
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
  lastTime = now;
  updateSkinTime(dt);

  if (state === 'playing') {
    handleInput();
    startBackgroundMusic();

    botAIManager.update(dt);

    for (const p of players.values()) updatePlayer(p, dt);
    checkHeadOn();

    // sound when the player leaves their land
    const idx = Math.floor(human.y) * CONFIG.MAP_W + Math.floor(human.x);
    const home = world.owner[idx] === human.id;
    if (wasHome && !home && human.alive) Sfx.trailStart();
    wasHome = home;

    if (human.area > peakArea) peakArea = human.area;

    if (!human.alive) showGameOver(false);
    else if (world.percent(human) >= CONFIG.WIN_PERCENT) showGameOver(true);
  }

  // camera follows the player smoothly
  if (human.alive) {
    const f = 1 - Math.pow(0.001, dt);
    camera.x += (human.x - camera.x) * f;
    camera.y += (human.y - camera.y) * f;
  }

  draw();
  hudTimer -= dt;
  if (hudTimer <= 0) { updateHud(); hudTimer = 0.25; }

  requestAnimationFrame(gameLoop);
}

restartGame();
requestAnimationFrame(gameLoop);

// handy for debugging in the browser console
window.__game = { world, human, players, camera };
