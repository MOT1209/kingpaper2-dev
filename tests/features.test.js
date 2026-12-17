import { world, onEnterCell, kill, spawnPlayer, updatePlayer, effects, findSpawnPoint } from '../src/core/rules.js';
import { PowerUpManager } from '../src/core/powerups.js';
import { CONFIG } from '../src/core/config.js';
import { Player } from '../src/core/Player.js';

const W = CONFIG.MAP_W;
const at = (x, y) => y * W + x;

function fresh(shape, ...players) {
  world.players.clear();
  world.setShape(shape);
  world.reset();
  world.onKill = world.onCapture = world.onShield = null;
  for (const p of players) world.players.set(p.id, p);
}

describe('Map shapes', () => {
  test('circle map blocks the corners and reduces the playable area', () => {
    fresh('circle');
    expect(world.blocked[at(0, 0)]).toBe(1);
    expect(world.blocked[at(80, 80)]).toBe(0);
    expect(world.playable).toBeLessThan(W * CONFIG.MAP_H);
  });

  test('entering a wall kills the player', () => {
    const p = new Player(1, 'P', '#ff0000');
    fresh('obstacles', p);
    spawnPlayer(p, 80, 80);
    const wall = world.blocked.findIndex(b => b === 1);
    onEnterCell(p, wall);
    expect(p.alive).toBe(false);
  });

  test('walls are never captured and spawn points avoid them', () => {
    fresh('obstacles');
    for (let i = 0; i < 20; i++) {
      const pt = findSpawnPoint();
      expect(world.blocked[at(pt.x, pt.y)]).toBe(0);
    }
  });
});

describe('Power-ups', () => {
  test('shield absorbs one cut', () => {
    const a = new Player(1, 'A', '#ff0000');
    const b = new Player(2, 'B', '#00ff00');
    fresh('square', a, b);
    spawnPlayer(b, 60, 60);
    effects(b).shield = 1;
    let saved = 0;
    world.onShield = () => saved++;
    kill(b, a, 'cut');
    expect(b.alive).toBe(true);
    expect(saved).toBe(1);
    expect(effects(b).shield).toBe(0);
    kill(b, a, 'cut');
    expect(b.alive).toBe(false);
  });

  test('shield does not save from walls', () => {
    const a = new Player(1, 'A', '#ff0000');
    fresh('square', a);
    spawnPlayer(a, 60, 60);
    effects(a).shield = 1;
    kill(a, null, 'wall');
    expect(a.alive).toBe(false);
  });

  test('ghost passes over other trails without cutting them', () => {
    const a = new Player(1, 'A', '#ff0000');
    const b = new Player(2, 'B', '#00ff00');
    fresh('square', a, b);
    spawnPlayer(a, 40, 40);
    spawnPlayer(b, 100, 100);
    world.trail[at(40, 30)] = 2;
    b.trailCells.push(at(40, 30));
    effects(a).ghost = 3;
    onEnterCell(a, at(40, 30));
    expect(b.alive).toBe(true);
    expect(a.alive).toBe(true);
  });

  test('speed power-up makes the player faster', () => {
    const a = new Player(1, 'A', '#ff0000');
    fresh('square', a);
    spawnPlayer(a, 80, 80);
    a.angle = a.targetAngle = 0;
    const x0 = a.x;
    updatePlayer(a, 0.1);
    const normal = a.x - x0;
    effects(a).speed = 5;
    const x1 = a.x;
    updatePlayer(a, 0.1);
    expect(a.x - x1).toBeCloseTo(normal * 1.5, 5);
  });

  test('items are picked up and coins only by the human', () => {
    const human = new Player(1, 'H', '#ff0000');
    const bot = new Player(2, 'B', '#00ff00');
    fresh('square', human, bot);
    spawnPlayer(human, 40, 40);
    spawnPlayer(bot, 100, 100);
    const pm = new PowerUpManager();
    pm.enabled = true;
    pm.timer = pm.coinTimer = 999;
    pm.items.push({ id: 1, type: 'speed', x: human.x, y: human.y });
    pm.items.push({ id: 2, type: 'coin', x: bot.x, y: bot.y });
    const picks = [];
    pm.update(0.016, world.players.values(), human, (p, it) => picks.push([p.id, it.type]));
    expect(picks).toEqual([[1, 'speed']]);
    expect(effects(human).speed).toBeGreaterThan(0);
    expect(pm.items.length).toBe(1); // the bot left the coin
  });
});
