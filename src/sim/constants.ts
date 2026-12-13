import { rad } from "../math";

export const DT = 1 / 60;
export const GRAVITY = 9.81;
export const RHO = 1.225;

export const AIRCRAFT = {
  mass: 12_000,
  wingArea: 48,
  maxFuel: 1_800,
  idleThrust: 12_000,
  milThrust: 118_000,
  abThrust: 210_000,
  stallAlpha: rad(15.5),
  onSpeedAlpha: rad(8.2),
  hookLength: 3.2,
  hookAft: 7.4,
  gearHeight: 2.15,
} as const;

export const CARRIER = {
  length: 332,
  beam: 40,
  deckWidth: 76,
  deckHeight: 20.4,
  hullHeight: 18,
  islandX: 24,
  islandZ: 38,
  islandLength: 22,
  islandWidth: 14,
  islandHeight: 22,
  angle: rad(9),
  speed: 14.0,
  wires: [46, 58, 70, 82] as const,
  wireHalfWidth: 11,
  landingHalfWidth: 10.5,
  landingLength: 108,
  rampLength: 8,
} as const;

export const GLIDESLOPE = rad(3.5);

export const LIMITS = {
  maxSinkForTrap: 7.2,
  hardDeckSink: 9.5,
  maxTrapSpeed: 82,
  maxLineupForTrap: 8.5,
  hookHeightWindow: 2.8,
} as const;
