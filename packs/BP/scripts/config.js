// Tunables for Jarvis Glasses. Ticks are 1/20 s.

export const ITEMS = {
  glasses: "jarvis:jarvis_glasses",
  designator: "jarvis:orbital_designator",
};

export const ORBITAL = {
  /** Max raycast distance when painting a target with the designator. */
  maxRange: 256,
  /** Refuse to fire on a target closer than this to the caller ("danger close"). */
  minSafeDistance: 10,
  /** Time from lock-on to impact. */
  chargeTicks: 80,
  /** Per-player cooldown after firing. */
  cooldownTicks: 20 * 30,

  /** Main impact. TNT is 4, a charged creeper is 6. */
  mainPower: 8,
  /** Ring of follow-up blasts around the impact point. */
  secondaryCount: 6,
  secondaryRadius: 6,
  secondaryPower: 4,
  /** Ticks between each follow-up blast. */
  secondaryInterval: 3,
  lightningBolts: 3,

  /** Upper bound for the power argument of /jarvis:orbital. */
  maxPower: 16,

  breaksBlocks: true,
  causesFire: true,

  /** How high above the target the beam starts. */
  beamHeight: 80,
};
