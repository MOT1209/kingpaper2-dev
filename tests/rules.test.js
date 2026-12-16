import { world } from '../src/core/rules.js';
import { CONFIG } from '../src/core/config.js';
import { onEnterCell, capture, kill, checkHeadOn, updatePlayer } from '../src/core/rules.js';
import { Player } from '../src/core/Player.js';

describe('King Territory - Phase 1', () => {
  beforeEach(() => {
    world.owner.fill(0);
    world.trail.fill(0);
    world.trailOrder.fill(0);
    world.players.clear();
    world.dirty = [];
  });

  test('player can move and leave trail', () => {
    const p = new Player(1, 'Test', '#FF0000');
    world.players.set(1, p);
    
    p.x = 50;
    p.y = 50;
    onEnterCell(p, 50 * CONFIG.MAP_W + 50);
    
    expect(world.trail[50 * CONFIG.MAP_W + 50]).toBe(1);
    expect(p.trailCells.length).toBe(1);
  });

  test('self-collision when running over own recent trail', () => {
    const p = new Player(1, 'Test', '#FF0000');
    world.players.set(1, p);
    
    // Build a trail for the player
    for (let i = 0; i < CONFIG.SAFE_TRAIL_TAIL + 2; i++) {
      const idx = 80 * CONFIG.MAP_W + 50 + i;
      world.trail[idx] = 1;
      world.trailOrder[idx] = i;
      p.trailCells.push(idx);
    }
    
    // Try to run over own trail (should die - trail is older than SAFE_TRAIL_TAIL)
    p.x = 82;
    p.y = 50;
    // The player is at position 82, we need to check cell 82
    // The trail at cell 82 has order 32 (index 32 in trailCells), 
    // and p.trailCells.length = 36 (SAFE_TRAIL_TAIL+2=5, wait)
    // Actually let's recalculate: SAFE_TRAIL_TAIL=3, so we add 5 cells (0-4), SAFE_TRAIL_TAIL+2 = 5
    // trailCells.length = 5, order at cell 82 would be 2 (index 2 in the loop)
    // p.trailCells.length - order = 5 - 2 = 3 <= 3 (SAFE_TRAIL_TAIL), so it's recent and safe
    // We need to test with an older cell
    
    // Let's check cell at index 50 (the oldest in our trail)
    const idx = 50 * CONFIG.MAP_W + 50;
    world.trail[idx] = 1;
    world.trailOrder[idx] = 0;
    p.trailCells.unshift(idx); // Add to front to simulate older trail
    
    p.x = 50;
    p.y = 50;
    onEnterCell(p, idx);
    
    expect(p.alive).toBe(false);
  });

  test('kill other player when cutting their trail', () => {
    const p1 = new Player(1, 'Player1', '#FF0000');
    const p2 = new Player(2, 'Player2', '#00FF00');
    world.players.set(1, p1);
    world.players.set(2, p2);
    
    const trailIdx = 80 * CONFIG.MAP_W + 50;
    world.trail[trailIdx] = 2;
    world.trailOrder[trailIdx] = 0;
    p2.trailCells.push(trailIdx);
    
    p1.x = 82;
    p1.y = 50;
    onEnterCell(p1, trailIdx);
    
    expect(p2.alive).toBe(false);
    expect(p1.kills).toBe(1);
  });

  test('head-on collision when two players meet', () => {
    const p1 = new Player(1, 'Player1', '#FF0000');
    const p2 = new Player(2, 'Player2', '#00FF00');
    world.players.set(1, p1);
    world.players.set(2, p2);
    
    p1.x = 80; p1.y = 80;
    p2.x = 80.1; p2.y = 80.1;
    
    checkHeadOn();
    
    expect(p1.alive || p2.alive).toBe(false);
  });

  test('wall collision kills player', () => {
    const p = new Player(1, 'Test', '#FF0000');
    world.players.set(1, p);
    
    // Wall collision is handled in updatePlayer, not onEnterCell
    // Test by putting player out of bounds and calling updatePlayer
    p.x = -0.5; // Just outside left wall
    p.y = 50;
    p.angle = Math.PI; // Facing left
    p.targetAngle = Math.PI;
    p.lastCell = 50 * CONFIG.MAP_W + 0;
    
    updatePlayer(p, 1/60); // One tick
    
    expect(p.alive).toBe(false);
  });
});
