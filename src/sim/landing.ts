import { CARRIER, LIMITS } from "./constants";
import { hookWorldPos } from "./flight";
import { islandBox, onFlightDeckFootprint, worldToDeck } from "./carrier";
import type { AircraftState, CarrierState, CrashKind, CrashResult, TrapResult } from "./types";

export function evaluateTrap(
  ac: AircraftState,
  carrier: CarrierState,
  opts?: { touchdown?: boolean },
): TrapResult {
  const hook = hookWorldPos(ac);
  const local = worldToDeck(carrier, hook);
  const first = CARRIER.wires[0];
  const last = CARRIER.wires[3];
  const inAlong = local.along >= first - 6 && local.along <= last + 7;
  const inWidth = Math.abs(local.right) <= CARRIER.wireHalfWidth + 2;
  const height = local.up;
  const sink = -ac.velocity.y;
  const speed = ac.airspeed;

  if (!inAlong || !inWidth) {
    return { kind: "none", wire: 0, reason: "not-in-zone" };
  }

  const closeToDeck = height < LIMITS.hookHeightWindow && height > -0.6;
  const touching = opts?.touchdown || closeToDeck;
  if (!touching) {
    if (local.along > last + 4 && height > 4) {
      return { kind: "bolter", wire: 0, reason: "too-high" };
    }
    return { kind: "none", wire: 0, reason: "too-high" };
  }

  if (!ac.hookDown) {
    return { kind: "bolter", wire: 0, reason: "hook-up" };
  }
  if (Math.abs(local.right) > LIMITS.maxLineupForTrap) {
    return { kind: "bolter", wire: 0, reason: "off-center" };
  }
  if (speed > LIMITS.maxTrapSpeed) {
    return { kind: "bolter", wire: 0, reason: "too-fast" };
  }
  if (sink > LIMITS.maxSinkForTrap) {
    return { kind: "none", wire: 0, reason: "not-in-zone" };
  }

  let best: 1 | 2 | 3 | 4 = 1;
  let bestDist = Infinity;
  for (let i = 0; i < 4; i++) {
    const d = Math.abs(local.along - CARRIER.wires[i]);
    if (d < bestDist) {
      bestDist = d;
      best = (i + 1) as 1 | 2 | 3 | 4;
    }
  }
  if (bestDist > 7.5) {
    return { kind: "bolter", wire: 0, reason: "skipped" };
  }
  return { kind: "catch", wire: best, reason: "ok" };
}

export function classifyCrash(ac: AircraftState, carrier: CarrierState): CrashResult {
  if (ac.hooked) return { crashed: false, kind: null };

  const local = worldToDeck(carrier, ac.position);
  const gearY = ac.position.y - (ac.gearDown ? 2.15 : 0.9);

  if (ac.position.y < 1.2) {
    return { crashed: true, kind: "water" };
  }

  const island = islandBox(carrier);
  if (Math.abs(ac.position.x - island.x) < island.hx + 4 &&
    Math.abs(ac.position.z - island.z) < island.hz + 4 &&
    ac.position.y < island.y + island.hy + 3 &&
    ac.position.y > island.y - island.hy - 2) {
    return { crashed: true, kind: "island" };
  }

  const nearRamp = local.along > -CARRIER.rampLength - 8 && local.along < 3;
  const onLine = Math.abs(local.right) < 14;
  if (
    nearRamp &&
    onLine &&
    local.along < 2 &&
    ac.position.y < local.deckY + 5.5 &&
    -ac.velocity.y > 1.5
  ) {
    return { crashed: true, kind: "ramp" };
  }

  const overDeck = onFlightDeckFootprint(local) && local.along > 2;
  if (overDeck && gearY <= local.deckY + 0.35) {
    if (!ac.gearDown) {
      return { crashed: true, kind: "gear-up" };
    }
    if (-ac.velocity.y > LIMITS.hardDeckSink) {
      return { crashed: true, kind: "hard-deck" };
    }
  }

  return { crashed: false, kind: null };
}

export function crashLabel(kind: CrashKind): string {
  switch (kind) {
    case "water":
      return "Ditched. The sea always wins.";
    case "ramp":
      return "Ramp strike. Stay on the ball.";
    case "island":
      return "Island strike. That's steel, not sky.";
    case "hard-deck":
      return "Hard landing. Sink rate too high.";
    case "gear-up":
      return "Gear-up landing. Put the wheels down.";
    default: {
      const _x: never = kind;
      return _x;
    }
  }
}
