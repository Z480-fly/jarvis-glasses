import { Player, system, world } from "@minecraft/server";
import { ORBITAL } from "./config.js";
import { chargeRadius, clamp, columnPoints, distance, formatCoords, progressBar, ringPoints } from "./geometry.js";

/** player.id -> tick when the cannon is ready again */
const cooldowns = new Map();
/** player.id of anyone with a strike currently charging */
const charging = new Set();

const PREFIX = "§b[JARVIS]§r ";

/** Engine calls on unloaded chunks or removed entities throw; visual effects should never break the strike. */
function safe(fn) {
  try {
    fn();
  } catch {
    // ignore
  }
}

function isLoaded(dimension, location) {
  try {
    return dimension.getBlock(location) !== undefined;
  } catch {
    return false;
  }
}

function particle(dimension, id, location) {
  safe(() => dimension.spawnParticle(id, location));
}

function nearbyPlayers(dimension, location, radius) {
  try {
    return dimension.getPlayers({ location, maxDistance: radius });
  } catch {
    return [];
  }
}

/** Ticks left on this player's cooldown, 0 if ready. */
export function cooldownRemaining(player) {
  const readyAt = cooldowns.get(player.id) ?? 0;
  return Math.max(0, readyAt - system.currentTick);
}

/**
 * Paint a target with the designator: raycast from the player's eyes.
 * Returns the impact point (top centre of the block hit) or undefined.
 */
export function acquireTarget(player) {
  const hit = player.getBlockFromViewDirection({
    maxDistance: ORBITAL.maxRange,
    includeLiquidBlocks: true,
    includePassableBlocks: false,
  });
  if (!hit) return undefined;
  const { x, y, z } = hit.block.location;
  return { x: x + 0.5, y: y + 1, z: z + 0.5 };
}

/**
 * Validate and start a strike. Must run in a context with write privileges
 * (not inside a before-event or custom command callback; wrap with system.run).
 *
 * @param {object} opts
 * @param {import("@minecraft/server").Dimension} opts.dimension
 * @param {{x:number,y:number,z:number}} opts.target
 * @param {import("@minecraft/server").Player} [opts.caller] player who fired (gets HUD, cooldown, safety checks)
 * @param {number} [opts.power] main blast power
 * @param {boolean} [opts.ignoreCooldown]
 * @returns {{ok: boolean, message: string}}
 */
export function fireOrbitalStrike({ dimension, target, caller, power = ORBITAL.mainPower, ignoreCooldown = false }) {
  power = clamp(power, 1, ORBITAL.maxPower);

  if (caller) {
    if (charging.has(caller.id)) {
      return { ok: false, message: "A strike is already charging. Stand by." };
    }
    const left = cooldownRemaining(caller);
    if (left > 0 && !ignoreCooldown) {
      return { ok: false, message: `Cannon recharging: ${Math.ceil(left / 20)}s remaining.` };
    }
    if (caller.dimension.id === dimension.id && distance(caller.location, target) < ORBITAL.minSafeDistance) {
      return { ok: false, message: "Danger close. Target is too near your position. Aborting." };
    }
  }

  if (!isLoaded(dimension, target)) {
    return { ok: false, message: `Target ${formatCoords(target)} is outside loaded terrain.` };
  }

  if (caller) {
    charging.add(caller.id);
    cooldowns.set(caller.id, system.currentTick + ORBITAL.chargeTicks + ORBITAL.cooldownTicks);
  }

  runSequence({ dimension, target, caller, power });
  return { ok: true, message: `Target locked at ${formatCoords(target)}. Impact in ${ORBITAL.chargeTicks / 20}s.` };
}

function runSequence({ dimension, target, caller, power }) {
  const start = system.currentTick;
  const total = ORBITAL.chargeTicks;
  let lastCount = -1;

  safe(() => dimension.playSound("beacon.activate", target, { volume: 4 }));
  if (caller) safe(() => caller.playSound("beacon.power", { volume: 1 }));

  for (const p of nearbyPlayers(dimension, target, 64)) {
    if (p.id === caller?.id) continue;
    safe(() => p.onScreenDisplay.setActionBar("§c⚠ ORBITAL STRIKE INBOUND ⚠"));
    safe(() => p.playSound("note.bass", { pitch: 0.5 }));
  }

  const charge = system.runInterval(() => {
    const elapsed = system.currentTick - start;
    const progress = elapsed / total;

    // Shrinking targeting ring on the ground.
    for (const pt of ringPoints(target, chargeRadius(progress), 20, elapsed * 0.15)) {
      particle(dimension, "minecraft:redstone_wire_dust_particle", { ...pt, y: pt.y + 0.1 });
    }
    // Thin guide beam that thickens as the cannon spins up.
    if (elapsed % 4 === 0 || progress > 0.6) {
      for (const pt of columnPoints(target, ORBITAL.beamHeight, progress > 0.6 ? 2 : 6)) {
        particle(dimension, "minecraft:endrod", pt);
      }
    }

    if (caller?.isValid) {
      const secs = Math.ceil((total - elapsed) / 20);
      safe(() =>
        caller.onScreenDisplay.setActionBar(
          `§bORBITAL CANNON §f${progressBar(progress)} §e${formatCoords(target)}`
        )
      );
      if (secs !== lastCount && secs <= 3 && secs > 0) {
        lastCount = secs;
        safe(() => caller.onScreenDisplay.setTitle(`§c${secs}`, { fadeInDuration: 0, stayDuration: 15, fadeOutDuration: 5 }));
        safe(() => caller.playSound("note.pling", { pitch: 0.6 + (3 - secs) * 0.3 }));
      }
    }

    if (elapsed >= total) {
      system.clearRun(charge);
      impact({ dimension, target, caller, power });
    }
  }, 1);
}

function impact({ dimension, target, caller, power }) {
  if (caller) charging.delete(caller.id);

  // Final full-height beam.
  for (const pt of columnPoints(target, ORBITAL.beamHeight, 1)) {
    particle(dimension, "minecraft:sonic_explosion", pt);
  }
  safe(() => dimension.playSound("mob.warden.sonic_boom", target, { volume: 8 }));
  safe(() => dimension.playSound("ambient.weather.thunder", target, { volume: 8 }));

  for (let i = 0; i < ORBITAL.lightningBolts; i++) {
    safe(() => dimension.spawnEntity("minecraft:lightning_bolt", target));
  }

  const options = {
    breaksBlocks: ORBITAL.breaksBlocks,
    causesFire: ORBITAL.causesFire,
    allowUnderwater: true,
    source: caller?.isValid ? caller : undefined,
  };

  safe(() => dimension.createExplosion(target, power, options));
  particle(dimension, "minecraft:huge_explosion_emitter", target);

  if (caller?.isValid) {
    safe(() => caller.onScreenDisplay.setTitle("§cIMPACT", { fadeInDuration: 0, stayDuration: 20, fadeOutDuration: 10 }));
  }

  // Follow-up ring of blasts, one at a time around the crater.
  const ring = ringPoints(target, ORBITAL.secondaryRadius, ORBITAL.secondaryCount);
  ring.forEach((pt, i) => {
    system.runTimeout(() => {
      safe(() => dimension.createExplosion(pt, ORBITAL.secondaryPower, options));
      particle(dimension, "minecraft:huge_explosion_emitter", pt);
    }, (i + 1) * ORBITAL.secondaryInterval);
  });

  system.runTimeout(() => {
    if (caller?.isValid) {
      caller.sendMessage(`${PREFIX}Strike confirmed at ${formatCoords(target)}. Cannon recharging (${ORBITAL.cooldownTicks / 20}s).`);
    }
  }, (ring.length + 2) * ORBITAL.secondaryInterval);
}

/** Notify a player when their cannon is ready again (checked once a second). */
system.runInterval(() => {
  const now = system.currentTick;
  for (const [id, readyAt] of cooldowns) {
    if (readyAt > now) continue;
    cooldowns.delete(id);
    const player = world.getEntity(id);
    if (player instanceof Player && player.isValid) {
      safe(() => player.onScreenDisplay.setActionBar("§aOrbital cannon ready."));
      safe(() => player.playSound("random.orb"));
    }
  }
}, 20);

export { PREFIX };
