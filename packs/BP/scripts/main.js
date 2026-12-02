import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  EquipmentSlot,
  Player,
  system,
  world,
} from "@minecraft/server";
import { ITEMS, ORBITAL } from "./config.js";
import { acquireTarget, fireOrbitalStrike, PREFIX } from "./orbital.js";

function isWearingGlasses(player) {
  try {
    const head = player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Head);
    return head?.typeId === ITEMS.glasses;
  } catch {
    return false;
  }
}

function say(player, text) {
  player.sendMessage(PREFIX + text);
}

// --- Orbital Strike Designator --------------------------------------------
// Use (right-click / hold on touch) while wearing the glasses to paint the
// block you're looking at, up to ORBITAL.maxRange blocks away.

/** Use can fire both itemUse and playerInteractWithBlock on the same tick. */
const lastUseTick = new Map();

function onDesignatorUse(player) {
  const now = system.currentTick;
  if (lastUseTick.get(player.id) === now) return;
  lastUseTick.set(player.id, now);

  if (!isWearingGlasses(player)) {
    say(player, "§7The designator needs a targeting link. Put on your Jarvis Glasses.");
    return;
  }

  const target = acquireTarget(player);
  if (!target) {
    say(player, `No target in range (${ORBITAL.maxRange} blocks).`);
    return;
  }

  const result = fireOrbitalStrike({ dimension: player.dimension, target, caller: player });
  say(player, result.ok ? result.message : `§c${result.message}`);
}

world.afterEvents.itemUse.subscribe(({ itemStack, source }) => {
  if (itemStack?.typeId === ITEMS.designator) onDesignatorUse(source);
});

world.afterEvents.playerInteractWithBlock.subscribe(({ itemStack, player, isFirstEvent }) => {
  if (isFirstEvent && itemStack?.typeId === ITEMS.designator) onDesignatorUse(player);
});

// --- /jarvis:orbital [target] [power] ----------------------------------------
// Operator command. With no target it strikes where the caller is looking.

system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  customCommandRegistry.registerCommand(
    {
      name: "jarvis:orbital",
      description: "Call down an orbital strike at a location (or where you are looking).",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: true,
      optionalParameters: [
        { name: "target", type: CustomCommandParamType.Location },
        { name: "power", type: CustomCommandParamType.Integer },
      ],
    },
    (origin, target, power) => {
      const source = origin.sourceEntity ?? origin.initiator;
      const caller = source instanceof Player ? source : undefined;
      const dimension = source?.dimension ?? origin.sourceBlock?.dimension;

      if (!dimension) {
        return { status: CustomCommandStatus.Failure, message: "No dimension to target." };
      }
      if (!target && !caller) {
        return { status: CustomCommandStatus.Failure, message: "Specify a target location." };
      }

      // Command callbacks are read-only; do the work next tick.
      system.run(() => {
        const at = target ?? acquireTarget(caller);
        if (!at) {
          say(caller, `No target in range (${ORBITAL.maxRange} blocks).`);
          return;
        }
        const result = fireOrbitalStrike({
          dimension,
          target: at,
          caller,
          power: power ?? ORBITAL.mainPower,
          ignoreCooldown: true,
        });
        if (caller) say(caller, result.ok ? result.message : `§c${result.message}`);
        else if (!result.ok) console.warn(`[jarvis] orbital strike failed: ${result.message}`);
      });

      return { status: CustomCommandStatus.Success };
    }
  );
});
