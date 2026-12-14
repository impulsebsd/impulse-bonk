import { describe, expect, it } from 'vitest';
import { createEmptyInputFrame, type EnemyState, type SimState } from '../src/contracts/index';
import { createSimEngine } from '../src/sim/engine';

function nearbyDummy(): EnemyState {
  return {
    id: 9001,
    enemyId: 'Goblin',
    role: 'normal',
    pos: { x: 2.2, y: 0, z: 0.2 },
    prevPos: { x: 2.2, y: 0, z: 0.2 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    hp: 800,
    maxHp: 800,
    radius: 0.6,
    height: 1.4,
    damage: 4,
    moveSpeed: 2,
    attackTimer: 2,
    stunTimer: 0,
    charmedTimer: 0,
    isBoss: false,
    isElite: false,
    eliteTags: [],
    debuffs: [],
    phaseIndex: 0,
    weaponStealCooldown: 0,
  };
}

describe('impulse burst', () => {
  it('releases a shockwave when the meter is full and an enemy is in reach', () => {
    const engine = createSimEngine();
    engine.initRun({ seed: 7, characterId: 'Fox', mapId: 'Forest', mapTier: 1 });
    const state = engine.getState() as SimState;
    const enemy = nearbyDummy();
    state.enemies.push(enemy);
    state.player.impulse = 1;
    state.player.impulseLock = 0;
    state.player.vel.x = 14;
    state.player.pos.x = 0;
    state.player.pos.z = 0;

    const events = engine.step(createEmptyInputFrame());
    const burst = events.find((ev) => ev.type === 'impulse_burst');
    expect(burst && burst.type === 'impulse_burst' ? burst.hits : 0).toBeGreaterThan(0);
    expect(enemy.hp).toBeLessThan(800);
    expect(state.player.impulse ?? 1).toBe(0);
    expect(state.player.impulseLock ?? 0).toBeGreaterThan(0);
  });

  it('does not fire into empty space', () => {
    const engine = createSimEngine();
    engine.initRun({ seed: 8, characterId: 'Fox', mapId: 'Forest', mapTier: 1 });
    const state = engine.getState() as SimState;
    state.enemies.length = 0;
    state.player.impulse = 1;
    state.player.vel.x = 14;
    const events = engine.step(createEmptyInputFrame());
    expect(events.some((ev) => ev.type === 'impulse_burst')).toBe(false);
    expect(state.player.impulse ?? 0).toBeGreaterThan(0.9);
  });

  it('round-trips a suspended run snapshot', () => {
    const engine = createSimEngine();
    const started = engine.initRun({ seed: 42, characterId: 'Calcium', mapId: 'Desert', mapTier: 2 });
    started.player.level = 6;
    started.player.kills = 11;
    started.player.impulse = 0.4;
    const restored = createSimEngine().restoreSuspendedRun(structuredClone(started), {
      shopLevels: { Weapons: 1 },
    });
    expect(restored).not.toBeNull();
    expect(restored?.player.level).toBe(6);
    expect(restored?.player.kills).toBe(11);
    expect(restored?.mapId).toBe('Desert');
    expect(restored?.player.impulse).toBe(0.4);
  });
});
