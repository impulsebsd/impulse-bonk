/**
 * Impulse Bonk — kinetic burst.
 *
 * Speed (slides and bunny-hops especially) fills a charge. At full charge the
 * next moment an enemy is in reach, the player releases a short melee shockwave.
 * The meter does not fire into empty air, so cruising stays quiet and readable.
 */

import type { EnemyState, GameCatalog, SimEvent, SimState } from '../contracts/index';
import { applyDamageToEnemy } from './damage';

const SPEED_THRESHOLD = 9.2;
const GAIN_PER_SEC = 0.42;
const DECAY_PER_SEC = 0.28;
export const IMPULSE_RADIUS = 4.4;
const LOCK_SEC = 0.9;
const MAX_TARGETS = 10;

export function stepImpulse(
  state: SimState,
  catalog: Readonly<GameCatalog>,
  dt: number,
  rng: () => number,
  events: SimEvent[],
  onEnemyKilled: (enemy: EnemyState, isExecute: boolean, weaponId?: string) => void,
): void {
  const player = state.player;
  if (player.dead || state.phase !== 'playing') return;

  let lock = player.impulseLock ?? 0;
  let charge = player.impulse ?? 0;
  if (lock > 0) {
    player.impulseLock = Math.max(0, lock - dt);
    player.impulse = charge;
    return;
  }

  const speed = Math.hypot(player.vel.x, player.vel.z);
  const armed = charge >= 1;
  if (speed >= SPEED_THRESHOLD) {
    const boost = player.isSliding || player.bhopStreak > 0 ? 1.35 : 1;
    charge = Math.min(1, charge + dt * GAIN_PER_SEC * boost * (speed / SPEED_THRESHOLD));
  } else if (!armed || speed < 3) {
    charge = Math.max(0, charge - dt * DECAY_PER_SEC * (armed ? 0.35 : 1));
  }
  player.impulse = charge;
  player.impulseLock = 0;
  if (charge < 1) return;

  const base =
    (12 + speed * 1.15) *
    Math.max(0.4, player.stats.DamageMultiplier) *
    Math.max(0.4, player.stats.MeleeDamageMultiplier);

  let hits = 0;
  let dealt = 0;
  for (let i = 0; i < state.enemies.length; i++) {
    const enemy = state.enemies[i]!;
    if (enemy.hp <= 0) continue;
    const dx = enemy.pos.x - player.pos.x;
    const dz = enemy.pos.z - player.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > IMPULSE_RADIUS + enemy.radius) continue;

    const before = enemy.hp;
    applyDamageToEnemy(
      state,
      catalog,
      enemy,
      {
        baseDamage: base,
        element: 'Physical',
        procCoefficient: 0.4,
        weaponId: 'ImpulseBurst',
        isMelee: true,
        isProcDamage: true,
        knockback: 12,
      },
      rng,
      events,
      { skipItemProcs: true, onEnemyKilled },
    );
    if (enemy.hp < before) {
      hits += 1;
      dealt += before - enemy.hp;
      const len = dist > 0.001 ? dist : 1;
      enemy.vel.x += (dx / len) * 16;
      enemy.vel.z += (dz / len) * 16;
      enemy.stunTimer = Math.max(enemy.stunTimer, 0.2);
    }
    if (hits >= MAX_TARGETS) break;
  }

  if (hits === 0) return;
  player.impulse = 0;
  player.impulseLock = LOCK_SEC;
  events.push({
    type: 'impulse_burst',
    tick: state.tick,
    pos: { x: player.pos.x, y: player.pos.y, z: player.pos.z },
    radius: IMPULSE_RADIUS,
    hits,
    amount: Math.round(dealt),
  });
}
