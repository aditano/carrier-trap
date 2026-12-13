import { add, rad, v3 } from "../math";
import { CARRIER } from "./constants";
import type { CarrierState, DeckLocal, Environment } from "./types";

export function createCarrier(z = 0): CarrierState {
  return {
    position: v3(0, 0, z),
    heading: 0,
    speed: CARRIER.speed,
    heave: 0,
    deckPitch: 0,
    time: 0,
  };
}

export function stepCarrier(c: CarrierState, env: Environment, dt: number): CarrierState {
  const time = c.time + dt;
  const omega = (Math.PI * 2) / env.swellPeriod;
  const heave = env.swellAmp * Math.sin(omega * time);
  const deckPitch = rad(0.35) * (env.swellAmp / 1.2) * Math.sin(omega * time + 0.7);
  const heading = c.heading;
  const vx = Math.sin(heading) * c.speed;
  const vz = Math.cos(heading) * c.speed;
  return {
    ...c,
    time,
    heave,
    deckPitch,
    position: add(c.position, v3(vx * dt, 0, vz * dt)),
  };
}

export function deckHeight(c: CarrierState, alongShip: number): number {
  return CARRIER.deckHeight + c.heave + Math.sin(c.deckPitch) * alongShip;
}

export function shipAxes(c: CarrierState) {
  const fwd = v3(Math.sin(c.heading), 0, Math.cos(c.heading));
  const right = v3(Math.cos(c.heading), 0, -Math.sin(c.heading));
  return { fwd, right };
}

export function landingAxes(c: CarrierState) {
  const yaw = c.heading - CARRIER.angle;
  const fwd = v3(Math.sin(yaw), 0, Math.cos(yaw));
  const right = v3(Math.cos(yaw), 0, -Math.sin(yaw));
  return { yaw, fwd, right };
}

/** Origin at the round-down (aft end of landing area) on centerline. */
export function rampWorld(c: CarrierState) {
  const { fwd, right } = shipAxes(c);
  const { fwd: land } = landingAxes(c);
  const stern = add(c.position, {
    x: fwd.x * (-CARRIER.length * 0.48),
    y: 0,
    z: fwd.z * (-CARRIER.length * 0.48),
  });
  const offset = 18;
  return add(add(stern, { x: land.x * 6, y: 0, z: land.z * 6 }), {
    x: right.x * -offset,
    y: deckHeight(c, -CARRIER.length * 0.48),
    z: right.z * -offset,
  });
}

export function worldToDeck(c: CarrierState, world: { x: number; y: number; z: number }): DeckLocal {
  const ramp = rampWorld(c);
  const { yaw, fwd, right } = landingAxes(c);
  const dx = world.x - ramp.x;
  const dy = world.y - ramp.y;
  const dz = world.z - ramp.z;
  const along = dx * fwd.x + dz * fwd.z;
  const rightOff = dx * right.x + dz * right.z;
  const deckY = ramp.y + Math.sin(c.deckPitch) * along;
  return { along, right: rightOff, up: dy, deckY, centerlineYaw: yaw };
}

export function wireWorld(c: CarrierState, index: 1 | 2 | 3 | 4) {
  const along = CARRIER.wires[index - 1];
  const ramp = rampWorld(c);
  const { fwd, right } = landingAxes(c);
  return {
    x: ramp.x + fwd.x * along,
    y: ramp.y + Math.sin(c.deckPitch) * along,
    z: ramp.z + fwd.z * along,
    along,
    right,
  };
}

export function islandBox(c: CarrierState) {
  const { fwd, right } = shipAxes(c);
  const cx =
    c.position.x + right.x * CARRIER.islandX + fwd.x * CARRIER.islandZ;
  const cz =
    c.position.z + right.z * CARRIER.islandX + fwd.z * CARRIER.islandZ;
  return {
    x: cx,
    y: CARRIER.deckHeight + c.heave + CARRIER.islandHeight * 0.5,
    z: cz,
    hx: CARRIER.islandWidth * 0.5,
    hy: CARRIER.islandHeight * 0.5,
    hz: CARRIER.islandLength * 0.5,
  };
}

export function onFlightDeckFootprint(local: DeckLocal): boolean {
  const shipAlong = local.along * Math.cos(CARRIER.angle) + local.right * Math.sin(CARRIER.angle);
  return (
    local.along > -CARRIER.rampLength &&
    local.along < CARRIER.landingLength + 90 &&
    Math.abs(local.right) < CARRIER.deckWidth * 0.55 &&
    shipAlong > -20
  );
}
