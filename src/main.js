import { CONFIG } from './core/config.js';
import { world } from './core/rules.js';
import { updatePlayer, checkHeadOn, capture, onEnterCell } from './core/rules.js';
import { Player } from './core/Player.js';
import { getInputManager, getInputDirection, isCapturePressed } from './input/Input.js';
import { BotAIManager } from './ai/BotAI.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hud = document.getElementById('hud');
const gameover = document.getElementById('gameover');

let dpr = window.devicePixelRatio || 1;

function resizeCanvas() {
  dpr = window.devicePixelRatio || 1;
  const w = CONFIG.MAP_W * CONFIG.CELL_PX;
  const h = CONFIG.MAP_H * CONFIG.CELL_PX;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx.scale(dpr, dpr);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Initialize Input Manager (creates touch joystick + capture button)
const inputManager = getInputManager();

// Players
const players = new Map();

// Human player
const human = new Player(1, 'Player', '#3B82F6');
human.x = CONFIG.MAP_W / 2;
human.y = CONFIG.MAP_H / 2;
human.targetAngle = Math.PI / 2;
players.set(1, human);

// Bots
const botCount = CONFIG.BOT_COUNT;
for (let i = 0; i < botCount; i++) {
  const angle = (i / botCount) * Math.PI * 2;
  const p = new Player(i + 2, `Bot ${String.fromCharCode(65 + i)}`, CONFIG.COLORS[i], true);
  p.x = CONFIG.MAP_W / 2 + Math.cos(angle) * CONFIG.SPAWN_RADIUS;
  p.y = CONFIG.MAP_H / 2 + Math.sin(angle) * CONFIG.SPAWN_RADIUS;
  p.targetAngle = Math.PI / 2;
  players.set(i + 2, p);
}

// Initialize Bot AI Manager
const botAIManager = new BotAIManager(players);
botAIManager.init();

/**
 * معالجة الإدخال للاعب البشري
 * يستخدم InputManager المدمج (لوحة مفاتيح + عصا تحكم باللمس)
 */
function handleInput() {
  // الحصول على اتجاه الحركة من لوحة المفاتيح أو عصا التحكم
  const dir = getInputDirection();
  
  if (dir.x !== 0 || dir.y !== 0) {
    // تحويل المتجه إلى زاوية
    human.targetAngle = Math.atan2(dir.y, dir.x);
  }
  
  // زر الاستيلاء (Space أو زر اللمس)
  if (isCapturePressed()) {
    const idx = Math.floor(human.y) * CONFIG.MAP_W + Math.floor(human.x);
    if (world.owner[idx] === human.id) {
      capture(human);
    }
  }
}

// Initialize territory for all players
function initTerritory() {
  for (const p of players.values()) {
    const cx = Math.floor(p.x);
    const cy = Math.floor(p.y);
    for (let dy = -CONFIG.SPAWN_RADIUS; dy <= CONFIG.SPAWN_RADIUS; dy++) {
      for (let dx = -CONFIG.SPAWN_RADIUS; dx <= CONFIG.SPAWN_RADIUS; dx++) {
        if (dx*dx + dy*dy <= CONFIG.SPAWN_RADIUS*CONFIG.SPAWN_RADIUS) {
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && x < CONFIG.MAP_W && y >= 0 && y < CONFIG.MAP_H) {
            const idx = y * CONFIG.MAP_W + x;
            world.setOwner(idx, p.id);
            world.trail[idx] = p.id;
            p.trailCells.push(idx);
          }
        }
      }
    }
    // Update bbox
    const x0 = cx - CONFIG.SPAWN_RADIUS;
    const y0 = cy - CONFIG.SPAWN_RADIUS;
    const x1 = cx + CONFIG.SPAWN_RADIUS;
    const y1 = cy + CONFIG.SPAWN_RADIUS;
    p.bbox = {
      x0: Math.max(0, x0),
      y0: Math.max(0, y0),
      x1: Math.min(CONFIG.MAP_W - 1, x1),
      y1: Math.min(CONFIG.MAP_H - 1, y1)
    };
  }
}
initTerritory();

// Game loop
let state = 'playing';
let lastTime = 0;

// Debug: toggle AI info display
let showAIDebug = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyI') {
    showAIDebug = !showAIDebug;
  }
});

function draw() {
  const w = CONFIG.MAP_W;
  const h = CONFIG.MAP_H;
  const cellSize = CONFIG.CELL_PX;
  
  // Clear
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, w * cellSize, h * cellSize);
  
  // Draw owned cells
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const pid = world.owner[idx];
      if (pid && pid !== 0 && players.has(pid)) {
        ctx.fillStyle = players.get(pid).color + '80'; // 50% opacity
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      }
    }
  }
  
  // Draw trails
  for (const p of players.values()) {
    if (!p.alive || p.trailPoints.length < 2) continue;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.trailPoints[0].x * cellSize, p.trailPoints[0].y * cellSize);
    for (let i = 1; i < p.trailPoints.length; i++) {
      ctx.lineTo(p.trailPoints[i].x * cellSize, p.trailPoints[i].y * cellSize);
    }
    ctx.stroke();
  }
  
  // Draw players
  for (const p of players.values()) {
    if (!p.alive) continue;
    const x = p.x * cellSize;
    const y = p.y * cellSize;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, cellSize * 0.4, 0, Math.PI * 2);
    ctx.fill();
    
    // Direction indicator
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(p.angle) * cellSize * 0.6, y + Math.sin(p.angle) * cellSize * 0.6);
    ctx.stroke();
    
    // Debug: show bot state
    if (showAIDebug && p.isBot) {
      const ai = botAIManager.getBotAI(p.id);
      if (ai) {
        ctx.fillStyle = '#fff';
        ctx.font = '10px monospace';
        ctx.fillText(ai.state, x + 10, y - 10);
        
        // Draw target
        if (ai.targetCell) {
          ctx.strokeStyle = '#ffff00';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(ai.targetCell.x * cellSize, ai.targetCell.y * cellSize);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
  }
  
  // Draw HUD
  let hudText = 'King Territory | ';
  for (const p of players.values()) {
    if (p.alive) {
      hudText += `${p.name}: ${world.percent(p).toFixed(1)}%  `;
    }
  }
  hud.innerText = hudText;
}

function gameLoop(now) {
  const dt = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;
  
  if (state === 'playing') {
    handleInput();
    
    // Update Bot AI
    botAIManager.update(dt);
    
    // Update all alive players
    for (const p of players.values()) {
      if (!p.alive) continue;
      
      updatePlayer(p, dt);
    }
    
    // Check head-on collisions
    checkHeadOn();
    
    draw();
  }
  
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);