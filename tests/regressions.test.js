import { world, onEnterCell, capture, kill, spawnPlayer, updatePlayer } from '../src/core/rules.js';
import { CONFIG } from '../src/core/config.js';
import { Player } from '../src/core/Player.js';

const W = CONFIG.MAP_W;
const at = (x, y) => y * W + x;

function fresh(...players) {
  world.players.clear();
  world.reset();
  world.onKill = world.onCapture = null;
  for (const p of players) world.players.set(p.id, p);
}

describe('Regression fixes', () => {
  test('setOwner does not crash for players missing from the map', () => {
    fresh();
    expect(() => world.setOwner(at(5, 5), 9)).not.toThrow();
  });

  test('spawnPlayer gives territory, not a trail', () => {
    const p = new Player(1, 'P', '#ff0000');
    fresh(p);
    spawnPlayer(p, 40, 40);
    expect(p.area).toBeGreaterThan(20);
    expect(p.trailCells.length).toBe(0);
    expect(world.trail[at(40, 40)]).toBe(0);
    expect(world.owner[at(40, 40)]).toBe(1);
  });

  test('capturing does NOT erase other players territory', () => {
    const a = new Player(1, 'A', '#ff0000');
    const b = new Player(2, 'B', '#00ff00');
    fresh(a, b);
    spawnPlayer(a, 40, 40);
    spawnPlayer(b, 120, 120);
    const bArea = b.area;
    // a walks out of its land and back in
    for (let y = 36; y >= 30; y--) onEnterCell(a, at(40, y));
    for (let x = 41; x <= 46; x++) onEnterCell(a, at(x, 30));
    for (let y = 31; y <= 40; y++) onEnterCell(a, at(46, y));
    for (let x = 45; x >= 43; x--) onEnterCell(a, at(x, 40));
    expect(a.trailCells.length).toBe(0);
    expect(a.area).toBeGreaterThan(60);          // enclosed area was added
    expect(b.area).toBe(bArea);                   // b untouched
    expect(world.owner[at(120, 120)]).toBe(2);
  });

  test('area counters match the map after a capture', () => {
    const a = new Player(1, 'A', '#ff0000');
    fresh(a);
    spawnPlayer(a, 40, 40);
    for (let y = 36; y >= 32; y--) onEnterCell(a, at(40, y));
    for (let x = 41; x <= 44; x++) onEnterCell(a, at(x, 32));
    for (let y = 33; y <= 40; y++) onEnterCell(a, at(44, y));
    const counted = world.owner.reduce((n, id) => n + (id === 1), 0);
    expect(a.area).toBe(counted);
  });

  test('kill removes land and trail and fires onKill', () => {
    const a = new Player(1, 'A', '#ff0000');
    const b = new Player(2, 'B', '#00ff00');
    fresh(a, b);
    spawnPlayer(b, 60, 60);
    onEnterCell(b, at(60, 55));
    const events = [];
    world.onKill = (v, k, r) => events.push([v.id, k && k.id, r]);
    kill(b, a, 'cut');
    expect(b.alive).toBe(false);
    expect(b.area).toBe(0);
    expect(world.trail[at(60, 55)]).toBe(0);
    expect(world.owner[at(60, 60)]).toBe(0);
    expect(events).toEqual([[2, 1, 'cut']]);
    expect(a.kills).toBe(1);
  });

  test('first move after spawn does not walk across the map', () => {
    const p = new Player(1, 'P', '#ff0000');
    fresh(p);
    spawnPlayer(p, 80, 80);
    p.lastCell = -1;               // the old bug: Bresenham from (-1,-1)
    p.angle = p.targetAngle = 0;
    updatePlayer(p, 1 / 60);
    expect(p.alive).toBe(true);
    expect(p.trailCells.length).toBe(0);
  });

  test('a player who loses all land is eliminated', () => {
    const a = new Player(1, 'A', '#ff0000');
    const b = new Player(2, 'B', '#00ff00');
    fresh(a, b);
    spawnPlayer(a, 40, 40);
    // b owns a single cell inside the area a is about to enclose
    world.setOwner(at(42, 31), 2);
    b.x = 42.5; b.y = 31.5;
    for (let y = 36; y >= 29; y--) onEnterCell(a, at(40, y));
    for (let x = 41; x <= 44; x++) onEnterCell(a, at(x, 29));
    for (let y = 30; y <= 40; y++) onEnterCell(a, at(44, y));
    onEnterCell(a, at(43, 40)); // back home -> capture
    expect(b.alive).toBe(false);
  });
});
