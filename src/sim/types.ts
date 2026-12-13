import type { Vec3 } from "../math";

export type TimeOfDay = "day" | "dusk" | "night";

export interface Controls {
  pitch: number;
  roll: number;
  yaw: number;
  throttle: number;
  gearDown: boolean;
  flapsDown: boolean;
  hookDown: boolean;
  speedbrake: boolean;
}

export interface AircraftState {
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  throttle: number;
  gearDown: boolean;
  flapsDown: boolean;
  hookDown: boolean;
  speedbrake: boolean;
  fuel: number;
  stalled: boolean;
  onDeck: boolean;
  hooked: boolean;
  wire: 1 | 2 | 3 | 4 | 0;
  alpha: number;
  airspeed: number;
  touchdownSmoke: number;
}

export interface CarrierState {
  position: Vec3;
  heading: number;
  speed: number;
  heave: number;
  deckPitch: number;
  time: number;
}

export interface Environment {
  wind: Vec3;
  swellAmp: number;
  swellPeriod: number;
}

export interface Mission {
  id: string;
  name: string;
  blurb: string;
  timeOfDay: TimeOfDay;
  wind: Vec3;
  swellAmp: number;
  swellPeriod: number;
  fuel: number;
  startRange: number;
}

export type CrashKind = "water" | "ramp" | "island" | "hard-deck" | "gear-up";

export type PassKind = "none" | "catch" | "bolter" | "wave-off" | "crash";

export type Grade = "OK" | "Fair" | "No-Grade" | "Cut" | "Bolter" | "Wave-off" | "Crash";

export interface TrapResult {
  kind: "catch" | "bolter" | "none";
  wire: 1 | 2 | 3 | 4 | 0;
  reason:
    | "ok"
    | "hook-up"
    | "skipped"
    | "too-fast"
    | "off-center"
    | "too-high"
    | "not-in-zone";
}

export interface CrashResult {
  crashed: boolean;
  kind: CrashKind | null;
}

export interface GradeResult {
  grade: Grade;
  wire: 1 | 2 | 3 | 4 | 0;
  score: number;
  remarks: string;
  breakdown: { label: string; points: number }[];
}

export interface DeckLocal {
  along: number;
  right: number;
  up: number;
  deckY: number;
  centerlineYaw: number;
}
