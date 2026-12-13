import { describe, expect, it } from "vitest";
import { v3 } from "../math";
import { AIRCRAFT, CARRIER } from "./constants";
import { createCarrier, rampWorld, landingAxes, worldToDeck } from "./carrier";
import { spawnAircraft } from "./flight";
import { classifyCrash, evaluateTrap } from "./landing";
import type { AircraftState } from "./types";

function jetAt(
  along: number,
  right: number,
  up: number,
  opts: Partial<AircraftState> = {},
  aimHook = false,
): {
  ac: AircraftState;
  carrier: ReturnType<typeof createCarrier>;
} {
  const carrier = createCarrier(0);
  carrier.heave = 0;
  carrier.deckPitch = 0;
  const ramp = rampWorld(carrier);
  const { fwd, right: r } = landingAxes(carrier);
  const acAlong = along + (aimHook ? AIRCRAFT.hookAft : 0);
  const pos = v3(
    ramp.x + fwd.x * acAlong + r.x * right,
    ramp.y + up + 1.5,
    ramp.z + fwd.z * acAlong + r.z * right,
  );
  const ac = spawnAircraft(pos, landingAxes(carrier).yaw, 70, 1000);
  ac.velocity = v3(fwd.x * 70, -3.2, fwd.z * 70);
  ac.gearDown = true;
  ac.hookDown = true;
  ac.flapsDown = true;
  Object.assign(ac, opts);
  return { ac, carrier };
}

describe("wire catch", () => {
  it("catches the 3-wire when hook and gear are down in the wire zone", () => {
    const { ac, carrier } = jetAt(CARRIER.wires[2], 0.4, 1.7, {}, true);
    const result = evaluateTrap(ac, carrier, { touchdown: true });
    expect(result.kind).toBe("catch");
    expect(result.wire).toBe(3);
  });

  it("selects the nearest wire from along-deck position", () => {
    const w1 = jetAt(CARRIER.wires[0], 0, 1.5, {}, true);
    const w4 = jetAt(CARRIER.wires[3], 0, 1.5, {}, true);
    expect(evaluateTrap(w1.ac, w1.carrier, { touchdown: true }).wire).toBe(1);
    expect(evaluateTrap(w4.ac, w4.carrier, { touchdown: true }).wire).toBe(4);
  });

  it("bolters when the hook is up", () => {
    const { ac, carrier } = jetAt(CARRIER.wires[2], 0, 1.6, { hookDown: false }, true);
    const result = evaluateTrap(ac, carrier, { touchdown: true });
    expect(result.kind).toBe("bolter");
    expect(result.reason).toBe("hook-up");
  });

  it("bolters when too fast through the wires", () => {
    const { ac, carrier } = jetAt(CARRIER.wires[1], 0, 1.6, {}, true);
    ac.airspeed = 95;
    const result = evaluateTrap(ac, carrier, { touchdown: true });
    expect(result.kind).toBe("bolter");
    expect(result.reason).toBe("too-fast");
  });

  it("returns none when still above the wire zone", () => {
    const { ac, carrier } = jetAt(CARRIER.wires[2], 0, 12, {}, true);
    const result = evaluateTrap(ac, carrier);
    expect(result.kind).toBe("none");
  });
});

describe("crash classification", () => {
  it("classifies water impact", () => {
    const { ac, carrier } = jetAt(200, 0, 40);
    ac.position.y = 0.4;
    expect(classifyCrash(ac, carrier).kind).toBe("water");
  });

  it("classifies a ramp strike short of the deck", () => {
    const { ac, carrier } = jetAt(-1.5, 0, 2.0);
    ac.velocity.y = -6;
    expect(classifyCrash(ac, carrier).kind).toBe("ramp");
  });

  it("classifies island collision", () => {
    const carrier = createCarrier();
    const ac = spawnAircraft(v3(CARRIER.islandX, CARRIER.deckHeight + 8, CARRIER.islandZ), 0, 40, 500);
    const hit = classifyCrash(ac, carrier);
    expect(hit.crashed).toBe(true);
    expect(hit.kind).toBe("island");
  });

  it("classifies gear-up deck contact as a crash", () => {
    const { ac, carrier } = jetAt(40, 0, 2.15, { gearDown: false, hookDown: true });
    ac.position.y = worldDeckY(carrier, ac) + 0.8;
    const hit = classifyCrash(ac, carrier);
    expect(hit.kind).toBe("gear-up");
  });

  it("classifies a hard deck hit from excess sink rate", () => {
    const { ac, carrier } = jetAt(50, 0, 2.2);
    ac.velocity.y = -12;
    ac.position.y = worldDeckY(carrier, ac) + 2.15;
    expect(classifyCrash(ac, carrier).kind).toBe("hard-deck");
  });

  it("does not crash a normal in-zone approach in the air", () => {
    const { ac, carrier } = jetAt(300, 0, 22);
    expect(classifyCrash(ac, carrier).crashed).toBe(false);
  });
});

function worldDeckY(carrier: ReturnType<typeof createCarrier>, ac: AircraftState): number {
  return worldToDeck(carrier, ac.position).deckY;
}
