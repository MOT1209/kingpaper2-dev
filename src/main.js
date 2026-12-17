import './style.css';
import { CONFIG } from './core/config.js';
import { world, updatePlayer, checkHeadOn, capture, spawnPlayer, findSpawnPoint, effects } from './core/rules.js';
import { Player } from './core/Player.js';
import { PowerUpManager, POWERUPS } from './core/powerups.js';
import { getInputManager, getInputDirection, isCapturePressed } from './input/Input.js';
import { BotAIManager, PERSONALITY } from './ai/BotAI.js';
import { SkinManager } from './ui/skins.js';
import { createMenu, MODES, MAPS, DIFFS } from './ui/menu.js';
import { drawPlayerBody, drawPlayerEyes, drawTrail, drawDeathEffect, updateSkinTime } from './render/skins.js';
import { Minimap } from './render/minimap.js';
import { TerritoryLayer } from './render/territory.js';
import { Effects, toast, vibrate } from './fx/effects.js';
import { Sfx } from './audio/Sfx.js';
import {
  getProgress, xpForGame, addXP, checkAchievements, checkChallenge, addTotals, recordBest,
  CHALLENGE_REWARD, xpForLevel, setTutorialDone,
} from './meta/progress.js';

const $ = (id) => document.getElementById(id);
const canvas = $('gameCanvas');
const ctx = canvas.getContext('2d');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ───────────── Canvas & camera ─────────────
let dpr = 1, viewW = 0, viewH = 0;
const camera = { x: CONFIG.MAP_W / 2, y: CONFIG.MAP_H / 2, scale: CONFIG.CELL_PX };

let lowQuality = false;

function resizeCanvas() {
  dpr = lowQuality ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = viewW + 'px';
  canvas.style.height = viewH + 'px';
  // ~42 cells across on big screens, but never smaller than 13px per cell (phones)
  camera.scale = Math.max(13, Math.min(viewW, viewH) / CONFIG.VIEW_CELLS);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

const input = getInputManager();
input.setTouchControlsVisible(false);

['click', 'keydown', 'touchstart'].forEach(evt => {
  window.addEventListener(evt, () => Sfx.init(), { once: true, passive: true });
});

let backgroundMusic = null;
function startMusic() { if (!backgroundMusic && !Sfx.isMuted()) backgroundMusic = Sfx.music(); }
function stopMusic() { if (backgroundMusic) { backgroundMusic.stop(); backgroundMusic = null; } }

// ───────────── Players ─────────────
const players = world.players;
players.clear();

const human = new Player(1, 'أنت', SkinManager.getEquippedSkinData().body.color || CONFIG.COLORS[0]);
human.alive = false;
players.set(1, human);

const BOT_NAMES = ['صقر', 'نمر', 'ذئب', 'فهد', 'نسر', 'ثعلب', 'أسد'];
const PERSONALITIES = ['balanced', 'aggressive', 'greedy', 'coward', 'balanced', 'aggressive', 'greedy'];
const botCount = CONFIG.BOT_COUNT;
for (let i = 0; i < botCount; i++) {
  const bot = new Player(i + 2, BOT_NAMES[i % BOT_NAMES.length], CONFIG.COLORS[(i + 1) % CONFIG.COLORS.length]);
  bot.isBot = true;
  bot.personality = PERSONALITIES[i % PERSONALITIES.length];
  players.set(bot.id, bot);
}

const botAI = new BotAIManager(players);
botAI.init();

const powerups = new PowerUpManager();
const fx = new Effects();
const minimap = new Minimap($('minimap'));
const territory = new TerritoryLayer();
const deaths = []; // death animations {x, y, color, skin, t, dur}

// ───────────── Game state ─────────────
let state = 'menu';            // menu | countdown | playing | paused | gameover
let settings = { ...getProgress().settings };
let g = null;                  // stats of the current game
let timeLeft = 0;
let countdown = 0;
let lastTime = 0;
let wasHome = true;
let danger = false, heartTimer = 0;
let showAIDebug = false;
let lastCoinSound = 0;
let deferredInstall = null;

function newGameStats() {
  return {
    kills: 0, captures: 0, powerups: 0, bestPercent: 0, peakArea: 0, startArea: 0,
    bestStreak: 0, killTimes: [], time: 0, coins: 0,
    mode: settings.mode, map: settings.map, difficulty: settings.difficulty, won: false, areaGained: 0,
  };
}

/** Spawn a player at (x, y) if the spot is clear, otherwise at a free point. */
function spawnSafe(p, x, y) {
  const R = CONFIG.SPAWN_RADIUS + 1;
  let ok = true;
  for (let dy = -R; dy <= R && ok; dy++) for (let dx = -R; dx <= R; dx++) {
    const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy;
    if (cx < 1 || cy < 1 || cx >= world.W - 1 || cy >= world.H - 1 || world.blocked[cy * world.W + cx]) { ok = false; break; }
  }
  if (!ok) ({ x, y } = findSpawnPoint());
  spawnPlayer(p, x, y);
}

/** Build the map and put every bot (and optionally the human) on it. */
function setupWorld(withHuman) {
  world.setShape(settings.map);
  world.reset();
  CONFIG.RESPAWN_BOTS = !withHuman || settings.mode !== 'survival';
  powerups.reset();
  fx.reset();
  deaths.length = 0;
  territory.invalidate();

  for (const p of players.values()) {
    p.alive = false; p.kills = 0; p.trailCells.length = 0; p.trailPoints.length = 0;
  }
  if (withHuman) {
    spawnSafe(human, CONFIG.MAP_W / 2, CONFIG.MAP_H / 2);
    human.angle = human.targetAngle = -Math.PI / 2;
  }
  const ring = Math.min(CONFIG.MAP_W, CONFIG.MAP_H) * 0.33;
  let i = 0;
  for (const bot of players.values()) {
    if (!bot.isBot) continue;
    const a = (i / botCount) * Math.PI * 2 + 0.3;
    spawnSafe(bot, CONFIG.MAP_W / 2 + Math.cos(a) * ring, CONFIG.MAP_H / 2 + Math.sin(a) * ring);
    bot.angle = bot.targetAngle = a + Math.PI;
    const ai = botAI.getBotAI(bot.id);
    if (ai) { ai.cancelRespawn(); ai.configure(settings.difficulty, bot.personality); ai.resetState(); }
    i++;
  }
}

// ───────────── Menu ─────────────
const menu = createMenu({
  onPlay: (s) => (getProgress().tutorialDone ? startGame(s) : startTutorial()),
  onSettingsChange: (s) => applySettings(s),
  onTutorial: () => startTutorial(),
  extraButtons: [
    { id: 'sound', label: () => (Sfx.isMuted() ? '🔇 الصوت' : '🔊 الصوت'), action: () => { Sfx.setMuted(!Sfx.isMuted()); if (Sfx.isMuted()) stopMusic(); } },
    { id: 'vibrate', label: () => (localStorage.getItem('king_vibrate') === 'off' ? '📴 الاهتزاز' : '📳 الاهتزاز'),
      action: () => localStorage.setItem('king_vibrate', localStorage.getItem('king_vibrate') === 'off' ? 'on' : 'off') },
    { id: 'fullscreen', label: () => (document.fullscreenElement ? '🗗 تصغير' : '⛶ ملء الشاشة'), action: toggleFullscreen },
    { id: 'install', label: () => '📲 ثبّت التطبيق', action: installApp },
  ],
});

// ───────────── Settings ─────────────
function applySettings(s) {
  Sfx.setVolume((s.sfx ?? 70) / 100);
  Sfx.setMusicVolume((s.music ?? 60) / 100);
  input.setLayout({ side: s.joySide || 'left', size: s.joySize || 'normal' });
  const low = s.quality === 'low';
  if (low !== lowQuality) {
    lowQuality = low;
    fx.particleScale = low ? 0.4 : 1;
    powerups.fancy = !low;
    resizeCanvas();
  }
}
applySettings(getProgress().settings);

// ───────────── Tips ─────────────
const TIPS = [
  '💡 ارجع إلى أرضك بسرعة — الخط الطويل خطر!',
  '💡 الدرع 🛡️ يحميك من قطع خطك مرة واحدة',
  '💡 الشبح 👻 يجعلك تمر فوق الخطوط بأمان',
  '💡 المغناطيس 🧲 يجذب العملات إليك',
  '💡 اقطع خط منافس لتربح 50 💰',
  '💡 عندما يتوهج خطك بالأحمر — عدو قريب، ارجع!',
  '💡 البوت «الجبان» نادراً ما يهاجم، و«الهجومي» يطاردك',
  '💡 استيلاء ضخم = عملات أكثر',
  '💡 في وضع البقاء لا عودة بعد الموت — العب بحذر',
  '💡 أنجز تحدي اليوم لتربح 150 💰 إضافية',
];

function showTip() {
  const s = getProgress().settings;
  const el = $('tip');
  if (s.tips === 'off' || s.tips === false || tutorial) { el.classList.remove('show'); return; }
  el.textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  el.classList.add('show');
}

// ───────────── Tutorial ─────────────
const isTouch = window.matchMedia('(pointer: coarse)').matches;
let tutorial = null; // { step, t, x, y }

const TUTORIAL_STEPS = [
  {
    text: isTouch ? '🕹️ حرّك لاعبك بعصا التحكم' : '⌨️ حرّك لاعبك بالأسهم أو WASD',
    sub: 'جرّب أن تتحرك قليلاً',
    done: (tu) => Math.hypot(human.x - tu.x, human.y - tu.y) > 4,
  },
  {
    text: '🚶 اخرج من أرضك الملوّنة',
    sub: 'عندما تخرج ترسم خلفك خطاً',
    done: () => human.trailCells.length > 8,
  },
  {
    text: '🏠 ارجع إلى أرضك الآن!',
    sub: 'كل المساحة التي أحطتها بخطك تصبح ملكك',
    done: () => g.captures >= 1,
  },
  {
    text: '✨ التقط القوة الخاصة المضيئة',
    sub: '⚡ سرعة · 🛡️ درع · 👻 شبح · 🧲 مغناطيس — ثم ارجع لأرضك',
    done: () => g.powerups >= 1 && human.trailCells.length === 0,
    duration: 20,
    enter: () => {
      // the basics are learned: never force the tutorial again, even if the player dies later
      setTutorialDone(true);
      // place it to the side of the player, so they have to steer to it
      const a = human.angle + Math.PI / 2;
      const x = Math.min(world.W - 6, Math.max(6, human.x + Math.cos(a) * 6));
      const y = Math.min(world.H - 6, Math.max(6, human.y + Math.sin(a) * 6));
      powerups.items.push({ id: 99999, type: 'speed', x, y });
      fx.ring(x, y, POWERUPS.speed.color, 3, 1);
    },
  },
  {
    text: '⚠️ احذر: إذا قطع أحدٌ خطك تخسر',
    sub: 'والعكس: اقطع خطوط البوتات لتربح 50 💰',
    duration: 5,
    enter: () => toast('🤖 البوتات بدأت تتحرك — كن حذراً!', 'info', 2500),
  },
  {
    text: '👑 امتلك 50% من الخريطة لتفوز!',
    sub: 'أنهيت الدرس — بالتوفيق يا بطل',
    duration: 4,
  },
];

function startTutorial() {
  menu.hide();
  startGame({ mode: 'classic', map: 'square', difficulty: 'easy' }, true);
}

function renderTutorial() {
  const el = $('tutorial');
  if (!tutorial) { el.classList.remove('show'); return; }
  const st = TUTORIAL_STEPS[tutorial.step];
  el.innerHTML = `
    <div class="step">الدرس التعليمي ${tutorial.step + 1}/${TUTORIAL_STEPS.length}</div>
    <div class="text">${st.text}</div>
    <div class="sub">${st.sub}</div>
    <div class="dots">${TUTORIAL_STEPS.map((_, i) => `<i class="${i <= tutorial.step ? 'on' : ''}"></i>`).join('')}</div>
    <button data-act="skip-tutorial">تخطي الدرس</button>`;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function finishTutorial(skipped) {
  if (!tutorial) return;
  tutorial = null;
  renderTutorial();
  const pr = getProgress();
  const reward = !skipped && !pr.tutorialRewarded;
  if (reward) pr.tutorialRewarded = true;
  setTutorialDone(true); // also saves tutorialRewarded
  if (reward) {
    SkinManager.addCoins(100);
    if (g) g.coins += 100;
    Sfx.achievement();
    toast('🎓 أنهيت الدرس! +100 💰', 'gold', 3000);
  }
}

function updateTutorial(dt) {
  if (!tutorial) return;
  const st = TUTORIAL_STEPS[tutorial.step];
  tutorial.t += dt;
  const passed = (st.done && st.done(tutorial)) || (st.duration && tutorial.t >= st.duration);
  if (!passed) return;
  Sfx.coin();
  tutorial.step++;
  tutorial.t = 0;
  tutorial.x = human.x; tutorial.y = human.y;
  if (tutorial.step >= TUTORIAL_STEPS.length) { finishTutorial(false); return; }
  const next = TUTORIAL_STEPS[tutorial.step];
  if (next.enter) next.enter();
  renderTutorial();
}

$('tutorial').addEventListener('click', (e) => {
  if (e.target.closest('button')?.dataset.act === 'skip-tutorial') { Sfx.click(); finishTutorial(true); }
});

function showMenu() {
  state = 'menu';
  stopMusic();
  $('hud').classList.add('hidden');
  $('side-hud').classList.add('hidden');
  $('danger').classList.remove('on');
  danger = false;
  $('gameover').style.display = 'none';
  $('pause').style.display = 'none';
  input.setTouchControlsVisible(false);
  settings = { ...getProgress().settings };
  setupWorld(false); // bots play in the background
  tutorial = null;
  renderTutorial();
  $('tip').classList.remove('show');
  menu.show('play');
}

// ───────────── Start / countdown ─────────────
function startGame(s, withTutorial = false) {
  menu.hide();
  settings = { ...getProgress().settings, ...s };
  tutorial = withTutorial ? { step: 0, t: 0, x: 0, y: 0 } : null;
  const pr = getProgress();
  human.name = pr.name || 'أنت';
  human.color = SkinManager.getEquippedSkinData().body.color || CONFIG.COLORS[0];
  setupWorld(true);
  g = newGameStats();
  g.startArea = g.peakArea = human.area;
  timeLeft = settings.mode === 'timed' ? 180 : 0;
  wasHome = true;
  danger = false;
  $('danger').classList.remove('on');
  camera.x = human.x; camera.y = human.y;

  $('gameover').style.display = 'none';
  $('pause').style.display = 'none';
  $('hud').classList.remove('hidden');
  $('side-hud').classList.remove('hidden');
  $('hud-timer-box').hidden = settings.mode !== 'timed';
  input.setTouchControlsVisible(true);
  updateHud();

  state = 'countdown';
  countdown = 3;
  lastCountShown = '';
  showCountdown('3');
  showTip();
  renderTutorial();
  if (tutorial) { tutorial.x = human.x; tutorial.y = human.y; }
  Sfx.tick();
  startMusic();
}

let lastCountShown = '';
function showCountdown(text) {
  if (text === lastCountShown) return;
  lastCountShown = text;
  const el = $('countdown');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth; // restart the animation
  if (text) el.classList.add('show');
}

// ───────────── Pause ─────────────
function pause() {
  if (state !== 'playing' && state !== 'countdown') return;
  state = 'paused';
  input.setTouchControlsVisible(false);
  $('danger').classList.remove('on');
  $('pause').innerHTML = `<div class="box">
    <h2>⏸ إيقاف مؤقت</h2>
    <p class="rank">${MODES[settings.mode].icon} ${MODES[settings.mode].name} · ${MAPS[settings.map].icon} ${MAPS[settings.map].name} · ${DIFFS[settings.difficulty].icon} ${DIFFS[settings.difficulty].name}</p>
    <div class="btns">
      <button class="btn-primary" data-act="resume">▶ متابعة</button>
      <button class="btn-ghost" data-act="restart">🔄 من جديد</button>
      <button class="btn-ghost" data-act="menu">🏠 القائمة</button>
    </div></div>`;
  $('pause').style.display = 'flex';
}

function resume() {
  if (state !== 'paused') return;
  $('pause').style.display = 'none';
  input.setTouchControlsVisible(true);
  state = 'playing';
  danger = false;
  lastTime = 0;
}

$('pause').addEventListener('click', (e) => {
  const act = e.target.closest('button')?.dataset.act;
  if (!act) return;
  Sfx.click();
  if (act === 'resume') resume();
  else if (act === 'restart') startGame(settings);
  else if (act === 'menu') showMenu();
});
$('pause-btn').addEventListener('click', () => { Sfx.click(); pause(); });

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'paused') resume(); else pause(); }
  if (e.code === 'KeyI') showAIDebug = !showAIDebug;
  if (e.code === 'KeyM') {
    Sfx.setMuted(!Sfx.isMuted());
    if (Sfx.isMuted()) stopMusic(); else if (state === 'playing') startMusic();
    toast(Sfx.isMuted() ? '🔇 الصوت مكتوم' : '🔊 الصوت يعمل');
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ───────────── Rule events ─────────────
const KILL_TEXT = { cut: 'قطعت خط', head: 'صدمت', land: 'استوليت على كل أرض', spawn: 'قطعت خط' };

world.onKill = (victim, killer, reason) => {
  const live = state === 'playing';
  const death = victim === human ? SkinManager.getEquippedSkinData() : { death: { type: 'explode', particles: 12, duration: 0.8 } };
  deaths.push({ x: victim.x, y: victim.y, color: victim.color, t: 0, skin: death, dur: death.death.duration || 0.8 });
  fx.burst(victim.x, victim.y, victim.color, victim === human ? 50 : 26, victim === human ? 12 : 9);
  if (!live) return;

  const near = Math.hypot(victim.x - human.x, victim.y - human.y) < 20;
  if (near) fx.shake(victim === human ? 16 : 6);

  if (victim === human) {
    Sfx.death();
    vibrate([80, 60, 200]);
    const by = killer && killer !== human ? ` — بواسطة <b>${esc(killer.name)}</b>`
      : reason === 'wall' ? ' — اصطدمت بالجدار' : reason === 'self' ? ' — قطعت خطك' : '';
    toast(`💀 خسرت${by}`, 'bad', 2500);
    return;
  }
  if (killer === human) {
    g.kills++;
    const now = g.time;
    g.killTimes.push(now);
    g.killTimes = g.killTimes.filter(t => now - t <= 10);
    g.bestStreak = Math.max(g.bestStreak, g.killTimes.length);
    SkinManager.addCoins(50);
    g.coins += 50;
    Sfx.kill();
    vibrate(40);
    fx.text(victim.x, victim.y - 1, '+50 💰', '#FACC15', 1.4);
    const streak = g.killTimes.length >= 2 ? ` 🔥 x${g.killTimes.length}` : '';
    toast(`⚔️ ${KILL_TEXT[reason] || 'قتلت'} <b>${esc(victim.name)}</b>! +50 💰${streak}`, 'kill');
  } else if (near && reason === 'cut') {
    Sfx.cut();
  }
};

world.onCapture = (p, gained) => {
  if (gained <= 0) return;
  fx.flashTerritory(p.id);
  if (p !== human || state !== 'playing') return;
  g.captures++;
  Sfx.capture();
  fx.ring(human.x, human.y, human.color, 5, 0.5);
  fx.text(human.x, human.y - 1.2, `+${gained}`, '#86EFAC', 1.2);
  const coins = Math.floor(gained / 10);
  if (coins > 0) { SkinManager.addCoins(coins); g.coins += coins; }
  if (gained >= 150) { toast(`🏰 استيلاء ضخم! +${gained} خلية`, 'gold'); vibrate(30); }
};

world.onShield = (p) => {
  fx.ring(p.x, p.y, '#38BDF8', 4, 0.6);
  if (p === human && state === 'playing') {
    Sfx.shield();
    vibrate(60);
    toast('🛡️ الدرع أنقذك!', 'good');
  }
};

function onPowerUp(p, item) {
  if (state !== 'playing') return;
  const def = POWERUPS[item.type];
  if (item.type === 'coin') {
    if (p !== human) return;
    SkinManager.addCoins(5);
    g.coins += 5;
    fx.text(item.x, item.y - 0.6, '+5', '#FACC15', 0.9);
    const now = performance.now();
    if (now - lastCoinSound > 90) { Sfx.coin(); lastCoinSound = now; }
    return;
  }
  fx.ring(item.x, item.y, def.color, 3, 0.4);
  if (p === human) {
    g.powerups++;
    Sfx.powerUp();
    vibrate(20);
    toast(`${def.icon} ${def.name}!`, 'good', 1400);
  }
}

// ───────────── Input ─────────────
function handleInput() {
  const dir = getInputDirection();
  if (dir.x !== 0 || dir.y !== 0) human.targetAngle = Math.atan2(dir.y, dir.x);
  if (isCapturePressed()) {
    const idx = Math.floor(human.y) * CONFIG.MAP_W + Math.floor(human.x);
    if (world.owner[idx] === human.id) capture(human);
  }
}

// ───────────── Danger ─────────────
function checkDanger(dt) {
  let d = false;
  if (human.alive && human.trailCells.length > 0 && effects(human).ghost <= 0) {
    if (human.trailCells.length > 40) d = true;
    else {
      const pts = human.trailPoints;
      for (const p of players.values()) {
        if (p === human || !p.alive) continue;
        if (Math.hypot(p.x - human.x, p.y - human.y) < 7) { d = true; break; }
        for (let i = pts.length - 1; i >= 0; i -= 3) {
          if (Math.abs(pts[i].x - p.x) < 4 && Math.abs(pts[i].y - p.y) < 4) { d = true; break; }
        }
        if (d) break;
      }
    }
  }
  if (d !== danger) { danger = d; $('danger').classList.toggle('on', d); }
  if (danger) {
    heartTimer -= dt;
    if (heartTimer <= 0) { Sfx.heartbeat(); heartTimer = 0.65; }
  } else heartTimer = 0;
}

// ───────────── Game over ─────────────
function endGame(won, reason) {
  if (state === 'gameover') return;
  state = 'gameover';
  stopMusic();
  input.setTouchControlsVisible(false);
  $('danger').classList.remove('on');
  danger = false;

  if (tutorial) { tutorial = null; renderTutorial(); }
  $('tip').classList.remove('show');
  g.won = won;
  g.areaGained = Math.max(0, g.peakArea - g.startArea);

  const unlockedByStats = SkinManager.updateStats({
    area: g.areaGained, kills: g.kills, games: 1, wins: won ? 1 : 0, time: g.time, deaths: won ? 0 : 1,
  }) || [];
  addTotals({ powerups: g.powerups, captures: g.captures });
  const newBest = recordBest(g.bestPercent, g.kills);
  const xp = xpForGame(g);
  const challengeDone = checkChallenge(g);
  const ups = addXP(xp + (challengeDone ? CHALLENGE_REWARD.xp : 0));
  const achievements = checkAchievements(g);

  if (won) { Sfx.levelUp(); vibrate([50, 50, 50, 50, 150]); }
  else if (ups.length) setTimeout(() => Sfx.levelUp(), 500);
  if (achievements.length) setTimeout(() => Sfx.achievement(), 900);

  const ranking = [...players.values()]
    .map(p => ({ p, area: p === human ? g.peakArea : p.area }))
    .sort((a, b) => b.area - a.area);
  const rank = ranking.findIndex(r => r.p === human) + 1;
  const pr = getProgress();
  const need = xpForLevel(pr.level);

  const rewards = [
    ...ups.map(u => `⭐ المستوى ${u.level}! +${u.coins} 💰${u.skin ? ` + جلد <b>${esc(u.skin.name)}</b>` : ''}`),
    ...achievements.map(a => `${a.icon} إنجاز: <b>${a.name}</b> +${a.reward} 💰`),
    ...(challengeDone ? [`🎯 أنجزت تحدي اليوم! +${CHALLENGE_REWARD.coins} 💰 +${CHALLENGE_REWARD.xp} XP`] : []),
    ...unlockedByStats.map(s => `🔓 فتحت جلد <b>${esc(s.name)}</b>`),
    ...(newBest ? ['🏆 رقم قياسي جديد!'] : []),
  ];

  $('gameover').innerHTML = `<div class="box">
    <h2>${won ? '🏆 انتصار!' : '💀 انتهت الجولة'}</h2>
    <p class="rank">${reason ? esc(reason) + ' · ' : ''}المركز ${rank} من ${players.size} · ${MODES[settings.mode].icon} ${MODES[settings.mode].name}</p>
    <div class="stats">
      <div class="stat"><span>🗺️ أكبر مساحة</span><b>${g.bestPercent.toFixed(1)}%</b></div>
      <div class="stat"><span>⚔️ قتلات</span><b>${g.kills}${g.bestStreak >= 2 ? ` (🔥 x${g.bestStreak})` : ''}</b></div>
      <div class="stat"><span>✨ قوى</span><b>${g.powerups}</b></div>
      <div class="stat"><span>⏱️ الوقت</span><b>${Math.floor(g.time / 60)}:${String(Math.floor(g.time % 60)).padStart(2, '0')}</b></div>
      <div class="stat coins"><span>💰 عملات</span><b>+${g.coins}</b></div>
      <div class="stat"><span>⭐ خبرة</span><b>+${xp} XP</b></div>
    </div>
    <div class="xp-line">المستوى ${pr.level} <div class="xpbar"><i style="width:${Math.min(100, (pr.xp / need) * 100)}%"></i></div></div>
    ${rewards.length ? `<div class="rewards">${rewards.map(r => `<div class="reward">${r}</div>`).join('')}</div>` : ''}
    <div class="btns">
      <button class="btn-primary" data-act="again">🔄 مرة أخرى</button>
      <button class="btn-ghost" data-act="share">📤 شارك</button>
      <button class="btn-ghost" data-act="menu">🏠 القائمة</button>
    </div></div>`;
  setTimeout(() => { if (state === 'gameover') $('gameover').style.display = 'flex'; }, won ? 300 : 1100);
}

$('gameover').addEventListener('click', (e) => {
  const act = e.target.closest('button')?.dataset.act;
  if (!act) return;
  Sfx.click();
  if (act === 'again') startGame(settings);
  else if (act === 'menu') showMenu();
  else if (act === 'share') shareResult();
});

async function shareResult() {
  const url = location.href.split(/[?#]/)[0];
  const text = g.won
    ? `🏆 فزت في King Territory واحتليت ${g.bestPercent.toFixed(1)}% من الخريطة مع ${g.kills} قتلات! هل تستطيع التغلب علي؟`
    : `👑 احتليت ${g.bestPercent.toFixed(1)}% من الخريطة وقتلت ${g.kills} في King Territory! هل تتغلب علي؟`;
  try {
    if (navigator.share) { await navigator.share({ title: 'King Territory', text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('📋 نُسخ النص والرابط — الصقه لأصدقائك', 'good');
  } catch {
    // the share sheet was closed
  }
}

// ───────────── Fullscreen / install / service worker ─────────────
function toggleFullscreen() {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement) {
      const r = (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
      if (r && r.catch) r.catch(() => toast('⛶ ملء الشاشة غير مدعوم هنا'));
    } else document.exitFullscreen?.();
  } catch { toast('⛶ ملء الشاشة غير مدعوم هنا'); }
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
async function installApp() {
  if (deferredInstall) {
    deferredInstall.prompt();
    try { await deferredInstall.userChoice; } catch { /* dismissed */ }
    deferredInstall = null;
  } else {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    toast(ios ? '📲 من Safari: زر المشاركة ← «إضافة إلى الشاشة الرئيسية»'
      : '📲 من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»', 'info', 4000);
  }
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('./sw.js');
      // cache the files this first visit already loaded, so the game works offline right away
      const files = performance.getEntriesByType('resource').map(e => e.name)
        .filter(u => u.startsWith(location.origin));
      const cache = await caches.open('king-territory-v2');
      await cache.addAll([...new Set(files)]);
    } catch { /* offline support is optional */ }
  });
}

// ───────────── Drawing ─────────────
const rgbaCache = new Map();
function withAlpha(color, alpha) {
  const key = color + alpha;
  let v = rgbaCache.get(key);
  if (v) return v;
  const m = /^#([0-9a-f]{6})$/i.exec(color || '');
  const n = m ? parseInt(m[1], 16) : 0x3b82f6;
  v = `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
  rgbaCache.set(key, v);
  return v;
}

function strokePath(pts, px) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x * px, pts[0].y * px);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * px, pts[i].y * px);
  ctx.stroke();
}

let viewRect = { x0: 0, y0: 0, x1: 0, y1: 0 };

function draw(time) {
  const s = camera.scale;
  const W = CONFIG.MAP_W, H = CONFIG.MAP_H;
  const px = CONFIG.CELL_PX;
  const skinData = SkinManager.getEquippedSkinData();
  const shake = fx.shakeOffset();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0f0f1e';
  ctx.fillRect(0, 0, viewW, viewH);

  const ox = viewW / 2 - camera.x * s + shake.x;
  const oy = viewH / 2 - camera.y * s + shake.y;
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);

  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, W, H);

  const cx0 = Math.max(0, Math.floor(-ox / s));
  const cy0 = Math.max(0, Math.floor(-oy / s));
  const cx1 = Math.min(W - 1, Math.ceil((viewW - ox) / s));
  const cy1 = Math.min(H - 1, Math.ceil((viewH - oy) / s));
  viewRect = { x0: -ox / s, y0: -oy / s, x1: (viewW - ox) / s, y1: (viewH - oy) / s };

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1 / s;
  ctx.beginPath();
  for (let x = cx0 - (cx0 % 4); x <= cx1 + 1; x += 4) { ctx.moveTo(x, cy0); ctx.lineTo(x, cy1 + 1); }
  for (let y = cy0 - (cy0 % 4); y <= cy1 + 1; y += 4) { ctx.moveTo(cx0, y); ctx.lineTo(cx1 + 1, y); }
  ctx.stroke();

  // territory and walls (pre-rendered layer, only changed cells are repainted)
  territory.update(human, fx);
  territory.draw(ctx);

  ctx.strokeStyle = 'rgba(255,80,80,0.8)';
  ctx.lineWidth = 3 / s;
  ctx.strokeRect(0, 0, W, H);

  powerups.draw(ctx, time, viewRect);

  // trails and players are drawn in CELL_PX pixel space
  const k = s / px;
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const p of players.values()) {
    if (!p.alive || p.trailPoints.length < 1) continue;
    const pts = [...p.trailPoints, { x: p.x, y: p.y }];
    if (effects(p).ghost > 0) ctx.globalAlpha = 0.45;
    if (p === human) {
      drawTrail(ctx, pts.map(q => ({ x: q.x * px, y: q.y * px })), p.color, skinData);
      if (danger) {
        ctx.strokeStyle = `rgba(239,68,68,${0.45 + 0.4 * Math.sin(time * 14)})`;
        ctx.lineWidth = px * 0.45;
        strokePath(pts, px);
      }
    } else {
      ctx.strokeStyle = withAlpha(p.color, 0.9);
      ctx.lineWidth = px * 0.35;
      strokePath(pts, px);
    }
    ctx.globalAlpha = 1;
  }

  for (const p of players.values()) {
    if (!p.alive) continue;
    const x = p.x * px, y = p.y * px;
    const radius = px * 0.55;
    const fxs = effects(p);
    if (fxs.ghost > 0) ctx.globalAlpha = 0.55;

    if (fxs.speed > 0) {
      ctx.fillStyle = 'rgba(250,204,21,0.35)';
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(x - Math.cos(p.angle) * i * radius * 0.7, y - Math.sin(p.angle) * i * radius * 0.7, radius * (1 - i * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (fxs.magnet > 0 && p === human) {
      ctx.strokeStyle = `rgba(248,113,113,${0.3 * (1 - ((time * 1.5) % 1))})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, px * 9 * ((time * 1.5) % 1), 0, Math.PI * 2); ctx.stroke();
    }

    if (p === human) {
      drawPlayerBody(ctx, x, y, radius, p.angle, skinData);
      drawPlayerEyes(ctx, x, y, radius, p.angle, skinData);
    } else {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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
    if (fxs.shield > 0) {
      ctx.strokeStyle = `rgba(56,189,248,${0.6 + 0.3 * Math.sin(time * 5)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, radius * 1.45, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `600 ${Math.round(px * 0.75)}px Cairo, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(p.name, x, y - radius - 4);

    if (showAIDebug && p.isBot) {
      const ai = botAI.getBotAI(p.id);
      if (ai) {
        ctx.fillStyle = '#ff0';
        ctx.font = '10px monospace';
        ctx.fillText(`${ai.state} · ${PERSONALITY[p.personality]?.label || ''}`, x, y + radius + 12);
      }
    }
  }

  for (const d of deaths) {
    drawDeathEffect(ctx, d.x * px, d.y * px, px * 0.55, d.color, d.skin, Math.min(1, d.t / d.dur));
  }

  // particles and floating texts in cell units
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
  fx.draw(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ───────────── HUD ─────────────
let hudTimer = 0;
function updateHud() {
  const pct = world.percent(human);
  $('hud-percent').textContent = `${pct.toFixed(1)}%`;
  let goal, bar;
  if (settings.mode === 'timed') {
    const top = [...players.values()].filter(p => p !== human).reduce((m, p) => Math.max(m, world.percent(p)), 0);
    goal = pct >= top ? '👑 في الصدارة' : `الأول: ${top.toFixed(1)}%`;
    bar = top > 0 ? Math.min(100, (pct / Math.max(top, pct)) * 100) : 100;
  } else if (settings.mode === 'survival') {
    const left = [...players.values()].filter(p => p.isBot && p.alive).length;
    goal = `💀 باقي ${left}`;
    bar = ((botCount - left) / botCount) * 100;
  } else {
    goal = `الهدف ${CONFIG.WIN_PERCENT}%`;
    bar = Math.min(100, (pct / CONFIG.WIN_PERCENT) * 100);
  }
  $('hud-goal').textContent = goal;
  $('hud-goalbar').style.width = `${bar}%`;
  $('hud-kills').textContent = g ? g.kills : 0;
  $('hud-coins').textContent = SkinManager.getCoins();
  if (settings.mode === 'timed') {
    const t = Math.max(0, Math.ceil(timeLeft));
    $('hud-timer').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    $('hud-timer-box').classList.toggle('low', t <= 10);
  }
  const fxs = effects(human);
  $('hud-effects').innerHTML = ['speed', 'ghost', 'magnet'].filter(k => fxs[k] > 0)
    .map(k => `<span class="fx-chip" style="--c:${POWERUPS[k].color}">${POWERUPS[k].icon} ${Math.ceil(fxs[k])}</span>`).join('')
    + (fxs.shield > 0 ? `<span class="fx-chip" style="--c:${POWERUPS.shield.color}">🛡️ x${fxs.shield}</span>` : '');

  const list = [...players.values()].filter(p => p.alive || p === human).sort((a, b) => b.area - a.area);
  const rows = list.slice(0, 5);
  if (!rows.includes(human)) rows.push(human);
  $('leaderboard').innerHTML = rows.map(p => `<li class="${p === human ? 'me' : ''}">
    <span><i class="dot" style="background:${p.color}"></i>${list.indexOf(p) + 1}. ${esc(p.name)}</span>
    <span>${world.percent(p).toFixed(1)}%</span></li>`).join('');
}

// ───────────── Main loop ─────────────
function simulate(dt, withHuman) {
  // in the first tutorial steps the bots wait, so the new player can learn safely
  const freezeBots = tutorial && tutorial.step < 4;
  if (!freezeBots) botAI.update(dt);
  powerups.update(dt, players.values(), withHuman ? human : null, onPowerUp);
  for (const p of players.values()) {
    if (freezeBots && p.isBot) continue;
    updatePlayer(p, dt);
  }
  checkHeadOn();
}

function gameLoop(now) {
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
  lastTime = now;
  const time = now / 1000;
  updateSkinTime(dt);

  if (state === 'menu') {
    simulate(dt, false);
    camera.x = CONFIG.MAP_W / 2 + Math.cos(time * 0.08) * 30;
    camera.y = CONFIG.MAP_H / 2 + Math.sin(time * 0.08) * 30;
  } else if (state === 'countdown') {
    const before = Math.ceil(countdown);
    countdown -= dt;
    const after = Math.ceil(countdown);
    if (countdown <= 0) {
      showCountdown('انطلق!');
      $('tip').classList.remove('show');
      setTimeout(() => { if (lastCountShown === 'انطلق!') showCountdown(''); }, 700);
      state = 'playing';
    } else if (after !== before) {
      showCountdown(String(after));
      Sfx.tick();
    }
  } else if (state === 'playing') {
    g.time += dt;
    handleInput();
    simulate(dt, true);

    const idx = Math.floor(human.y) * CONFIG.MAP_W + Math.floor(human.x);
    const home = world.owner[idx] === human.id;
    if (wasHome && !home && human.alive) Sfx.trailStart();
    wasHome = home;

    updateTutorial(dt);
    if (human.area > g.peakArea) g.peakArea = human.area;
    g.bestPercent = Math.max(g.bestPercent, world.percent(human));
    checkDanger(dt);

    if (!human.alive) endGame(false, '');
    else if (world.percent(human) >= CONFIG.WIN_PERCENT) endGame(true, `امتلكت ${CONFIG.WIN_PERCENT}% من الخريطة`);
    else if (settings.mode === 'timed') {
      const before = Math.ceil(timeLeft);
      timeLeft -= dt;
      if (Math.ceil(timeLeft) !== before && timeLeft <= 10 && timeLeft > 0) Sfx.tick();
      if (timeLeft <= 0) {
        const leader = [...players.values()].sort((a, b) => b.area - a.area)[0];
        endGame(leader === human, 'انتهى الوقت');
      }
    } else if (settings.mode === 'survival') {
      if (![...players.values()].some(p => p.isBot && p.alive)) endGame(true, 'آخر الناجين');
    }
  } else if (state === 'gameover') {
    simulate(dt, false);
  }

  if (state !== 'paused') {
    fx.update(dt);
    for (let i = deaths.length - 1; i >= 0; i--) {
      deaths[i].t += dt;
      if (deaths[i].t >= deaths[i].dur) deaths.splice(i, 1);
    }
  }

  if (human.alive && state !== 'menu') {
    const f = 1 - Math.pow(0.001, dt);
    camera.x += (human.x - camera.x) * f;
    camera.y += (human.y - camera.y) * f;
  }

  draw(time);
  if (state !== 'menu') {
    minimap.draw(dt, players, human, viewRect);
    hudTimer -= dt;
    if (hudTimer <= 0) { updateHud(); hudTimer = 0.2; }
  }

  requestAnimationFrame(gameLoop);
}

showMenu();
requestAnimationFrame(gameLoop);

// handy for debugging in the browser console
window.__game = {
  world, human, players, camera, powerups, fx,
  get state() { return state; },
  get stats() { return g; },
  start: (s) => startGame({ ...settings, ...s }),
  menu: showMenu,
  end: endGame,
};
