import {
  add,
  clamp,
  copy,
  cross,
  dot,
  length,
  madd,
  normalize,
  scale,
  sub,
  v3,
  wrapPi,
} from "../math";
import { AIRCRAFT, GRAVITY, RHO } from "./constants";
import type { AircraftState, Controls, Environment } from "./types";

export function emptyControls(): Controls {
  return {
    pitch: 0,
    roll: 0,
    yaw: 0,
    throttle: 0.62,
    gearDown: true,
    flapsDown: true,
    hookDown: true,
    speedbrake: false,
  };
}

export function spawnAircraft(
  position: { x: number; y: number; z: number },
  yaw: number,
  speed: number,
  fuel: number,
): AircraftState {
  const forward = forwardVec(yaw, 0);
  return {
    position: { ...position },
    velocity: scale(forward, speed),
    yaw,
    pitch: 0.06,
    roll: 0,
    pitchRate: 0,
    rollRate: 0,
    yawRate: 0,
    throttle: 0.62,
    gearDown: true,
    flapsDown: true,
    hookDown: true,
    speedbrake: false,
    fuel,
    stalled: false,
    onDeck: false,
    hooked: false,
    wire: 0,
    alpha: 0.08,
    airspeed: speed,
    touchdownSmoke: 0,
  };
}

export function forwardVec(yaw: number, pitch: number) {
  const cp = Math.cos(pitch);
  return v3(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
}

export function rightVec(yaw: number) {
  return v3(Math.cos(yaw), 0, -Math.sin(yaw));
}

export function upUnrolled(yaw: number, pitch: number) {
  return v3(
    Math.sin(yaw) * -Math.sin(pitch),
    Math.cos(pitch),
    Math.cos(yaw) * -Math.sin(pitch),
  );
}

export function axes(yaw: number, pitch: number, roll: number) {
  const forward = forwardVec(yaw, pitch);
  const right0 = rightVec(yaw);
  const up0 = upUnrolled(yaw, pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const up = {
    x: up0.x * cr - right0.x * sr,
    y: up0.y * cr - right0.y * sr,
    z: up0.z * cr - right0.z * sr,
  };
  const right = {
    x: right0.x * cr + up0.x * sr,
    y: right0.y * cr + up0.y * sr,
    z: right0.z * cr + up0.z * sr,
  };
  return { forward, up, right };
}

export function liftCoeff(alpha: number, flaps: boolean): number {
  const a0 = flaps ? -0.04 : 0;
  const cla = 4.6;
  const stall = AIRCRAFT.stallAlpha;
  const extra = flaps ? 0.42 : 0;
  const a = alpha - a0;
  if (Math.abs(a) <= stall) {
    return cla * a + extra;
  }
  const sign = Math.sign(a) || 1;
  const excess = Math.abs(a) - stall;
  return sign * (cla * stall - 2.4 * excess) + extra * 0.45;
}

export function dragCoeff(cl: number, controls: Pick<Controls, "gearDown" | "flapsDown" | "speedbrake">): number {
  const cd0 =
    0.022 +
    (controls.gearDown ? 0.028 : 0) +
    (controls.flapsDown ? 0.026 : 0) +
    (controls.speedbrake ? 0.055 : 0);
  return cd0 + 0.075 * cl * cl;
}

export function thrustNewtons(throttle: number, fuel: number): number {
  if (fuel <= 0) return 0;
  const t = clamp(throttle, 0, 1);
  if (t < 0.85) {
    const u = t / 0.85;
    return AIRCRAFT.idleThrust + u * (AIRCRAFT.milThrust - AIRCRAFT.idleThrust);
  }
  const u = (t - 0.85) / 0.15;
  return AIRCRAFT.milThrust + u * (AIRCRAFT.abThrust - AIRCRAFT.milThrust);
}

export function stepAircraft(
  state: AircraftState,
  input: Controls,
  env: Environment,
  dt: number,
): AircraftState {
  const next: AircraftState = {
    ...state,
    position: { ...state.position },
    velocity: { ...state.velocity },
    gearDown: input.gearDown,
    flapsDown: input.flapsDown,
    hookDown: input.hookDown,
    speedbrake: input.speedbrake,
  };

  next.throttle = clamp(input.throttle, 0, 1);
  const burn = (0.12 + next.throttle * 0.55 + (next.throttle > 0.85 ? 1.8 : 0)) * dt;
  next.fuel = Math.max(0, next.fuel - burn);

  if (next.hooked) {
    return stepHooked(next, dt);
  }

  const { forward, up, right } = axes(next.yaw, next.pitch, next.roll);
  const airVel = sub(next.velocity, env.wind);
  const as = length(airVel);
  next.airspeed = as;
  const airDir = as > 0.5 ? scale(airVel, 1 / as) : forward;

  const velFwd = dot(airVel, forward);
  const velUp = dot(airVel, up);
  next.alpha = Math.atan2(-velUp, Math.max(8, velFwd));
  const beta = Math.atan2(dot(airVel, right), Math.max(8, velFwd));
  next.stalled = Math.abs(next.alpha) > AIRCRAFT.stallAlpha;

  const cmdPitch = clamp(input.pitch, -1, 1) * (next.stalled ? 0.28 : 0.72);
  const cmdRoll = clamp(input.roll, -1, 1) * (next.stalled ? 0.35 : 1.15);
  const cmdYaw = clamp(input.yaw, -1, 1) * 0.45;

  const trim = input.flapsDown ? AIRCRAFT.onSpeedAlpha : 0.05;
  const stab = (trim - next.alpha) * 1.15 - next.pitchRate * 2.2;
  next.pitchRate += (cmdPitch + stab * dt * 4 - next.pitchRate) * Math.min(1, 8 * dt);
  next.rollRate += (cmdRoll - next.rollRate) * Math.min(1, 10 * dt);
  next.yawRate += (cmdYaw - 0.9 * beta - next.yawRate * 0.6 - next.yawRate) * Math.min(1, 7 * dt);

  if (next.stalled) {
    next.pitchRate -= 0.55 * dt;
  }

  next.pitch = clamp(next.pitch + next.pitchRate * dt, -1.15, 1.15);
  next.roll = clamp(next.roll + next.rollRate * dt, -1.4, 1.4);
  next.yaw = wrapPi(next.yaw + next.yawRate * dt + Math.sin(next.roll) * 0.35 * dt);

  const { forward: f2, up: u2 } = axes(next.yaw, next.pitch, next.roll);
  const q = 0.5 * RHO * as * as;
  const cl = liftCoeff(next.alpha, input.flapsDown);
  const cd = dragCoeff(cl, input);
  const lift = q * AIRCRAFT.wingArea * cl;
  const drag = q * AIRCRAFT.wingArea * cd;
  const thrust = thrustNewtons(next.throttle, next.fuel);

  const liftDir = normalize(cross(cross(airDir, u2), airDir));
  const dragDir = scale(airDir, -1);
  const force = add(
    add(scale(f2, thrust), scale(liftDir, lift)),
    add(scale(dragDir, drag), v3(0, -AIRCRAFT.mass * GRAVITY, 0)),
  );
  const accel = scale(force, 1 / AIRCRAFT.mass);
  next.velocity = madd(next.velocity, accel, dt);
  next.position = madd(next.position, next.velocity, dt);
  next.touchdownSmoke = Math.max(0, next.touchdownSmoke - dt);

  return next;
}

function stepHooked(state: AircraftState, dt: number): AircraftState {
  const along = forwardVec(state.yaw, 0);
  const rel = dot(state.velocity, along);
  const decel = 38;
  const nextRel = Math.max(0, rel - decel * dt);
  state.velocity = {
    x: along.x * nextRel,
    y: 0,
    z: along.z * nextRel,
  };
  state.position = madd(state.position, state.velocity, dt);
  state.pitch = lerpToward(state.pitch, 0.02, 6 * dt);
  state.roll = lerpToward(state.roll, 0, 8 * dt);
  state.throttle = 0;
  state.airspeed = nextRel;
  state.onDeck = true;
  state.stalled = false;
  return state;
}

function lerpToward(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, t);
}

export function hookWorldPos(state: AircraftState) {
  const { forward, up } = axes(state.yaw, state.pitch, state.roll);
  const down = state.hookDown ? 1.6 : 0.4;
  return add(state.position, add(scale(forward, -AIRCRAFT.hookAft), scale(up, -down)));
}

export function gearWorldY(state: AircraftState): number {
  return state.position.y - (state.gearDown ? AIRCRAFT.gearHeight : 0.9);
}

export function copyAircraft(from: AircraftState, to: AircraftState): void {
  to.position = copy(to.position, from.position);
  to.velocity = copy(to.velocity, from.velocity);
  to.yaw = from.yaw;
  to.pitch = from.pitch;
  to.roll = from.roll;
  to.pitchRate = from.pitchRate;
  to.rollRate = from.rollRate;
  to.yawRate = from.yawRate;
  to.throttle = from.throttle;
  to.gearDown = from.gearDown;
  to.flapsDown = from.flapsDown;
  to.hookDown = from.hookDown;
  to.speedbrake = from.speedbrake;
  to.fuel = from.fuel;
  to.stalled = from.stalled;
  to.onDeck = from.onDeck;
  to.hooked = from.hooked;
  to.wire = from.wire;
  to.alpha = from.alpha;
  to.airspeed = from.airspeed;
  to.touchdownSmoke = from.touchdownSmoke;
}
