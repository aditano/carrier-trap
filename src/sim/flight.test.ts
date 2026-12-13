import { describe, expect, it } from "vitest";
import { v3 } from "../math";
import { AIRCRAFT } from "./constants";
import {
  dragCoeff,
  emptyControls,
  liftCoeff,
  spawnAircraft,
  stepAircraft,
  thrustNewtons,
} from "./flight";

const calm = { wind: v3(), swellAmp: 0, swellPeriod: 10 };

describe("lift and stall", () => {
  it("increases lift with angle of attack before stall", () => {
    const low = liftCoeff(0.06, false);
    const mid = liftCoeff(0.12, false);
    expect(mid).toBeGreaterThan(low);
    expect(low).toBeGreaterThan(0);
  });

  it("drops lift after stall angle", () => {
    const pre = liftCoeff(AIRCRAFT.stallAlpha * 0.95, true);
    const post = liftCoeff(AIRCRAFT.stallAlpha + 0.12, true);
    expect(post).toBeLessThan(pre);
  });

  it("flaps add lift at the same alpha", () => {
    expect(liftCoeff(0.12, true)).toBeGreaterThan(liftCoeff(0.12, false));
  });

  it("marks the jet stalled when held at high alpha", () => {
    let ac = spawnAircraft(v3(0, 200, 0), 0, 70, 1000);
    const input = { ...emptyControls(), pitch: 1, throttle: 0.4, flapsDown: false, gearDown: false };
    for (let i = 0; i < 180; i++) {
      ac = stepAircraft(ac, input, calm, 1 / 60);
    }
    expect(ac.stalled).toBe(true);
    expect(ac.alpha).toBeGreaterThan(AIRCRAFT.stallAlpha);
  });
});

describe("throttle response", () => {
  it("maps throttle to increasing thrust, with afterburner above 0.85", () => {
    const idle = thrustNewtons(0, 1000);
    const mil = thrustNewtons(0.85, 1000);
    const ab = thrustNewtons(1, 1000);
    expect(mil).toBeGreaterThan(idle);
    expect(ab).toBeGreaterThan(mil);
    expect(thrustNewtons(1, 0)).toBe(0);
  });

  it("accelerates more at high throttle than at idle in level flight", () => {
    const high = runSpeed(0.95, 90);
    const low = runSpeed(0.2, 90);
    expect(high).toBeGreaterThan(low + 8);
  });

  it("speedbrake and gear increase drag", () => {
    const clean = dragCoeff(0.8, { gearDown: false, flapsDown: false, speedbrake: false });
    const dirty = dragCoeff(0.8, { gearDown: true, flapsDown: true, speedbrake: true });
    expect(dirty).toBeGreaterThan(clean);
  });
});

function runSpeed(throttle: number, frames: number): number {
  let ac = spawnAircraft(v3(0, 400, 0), 0, 70, 1800);
  const input = {
    ...emptyControls(),
    throttle,
    pitch: 0,
    gearDown: false,
    flapsDown: false,
    hookDown: false,
  };
  for (let i = 0; i < frames; i++) {
    ac = stepAircraft(ac, input, calm, 1 / 60);
    ac.pitch = 0.02;
    ac.roll = 0;
  }
  return ac.airspeed;
}
