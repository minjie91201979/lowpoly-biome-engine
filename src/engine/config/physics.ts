export const PHYS = {
  playerR: 0.62,
  animalR: 0.68,
  monsterR: 0.82,
  maxSlope: 1.2,
  camClearance: 1.8,
  pushIters: 3,
} as const;

export const JUMP = {
  gravity: 30,
  impulse: 24,
  doubleImpulse: 22,
  maxCount: 2,
} as const;
