import { clamp, deg } from "../math";
import { CARRIER, GLIDESLOPE } from "./constants";
import type { AircraftState, CarrierState, Grade, GradeResult, PassKind } from "./types";
import { worldToDeck } from "./carrier";

export interface ApproachSample {
  gsErrorDeg: number;
  lineupM: number;
  aoaError: number;
  range: number;
}

export function glideslopeErrorDeg(ac: AircraftState, carrier: CarrierState): number {
  const local = worldToDeck(carrier, ac.position);
  const range = Math.max(1, local.along < 0 ? Math.hypot(local.along, 8) : local.along);
  const expected = Math.tan(GLIDESLOPE) * range;
  const actual = local.up;
  const actualAngle = Math.atan2(actual, range);
  return deg(actualAngle - GLIDESLOPE) + (actual - expected) * 0.02;
}

export function lineupError(ac: AircraftState, carrier: CarrierState): number {
  return worldToDeck(carrier, ac.position).right;
}

export function meatballOffset(ac: AircraftState, carrier: CarrierState): number {
  const err = glideslopeErrorDeg(ac, carrier);
  return clamp(-err / 1.4, -1, 1);
}

export function lsoCall(
  ac: AircraftState,
  carrier: CarrierState,
  wavedOff: boolean,
): string | null {
  if (wavedOff) return "Wave off! Wave off!";
  const local = worldToDeck(carrier, ac.position);
  if (local.along > CARRIER.landingLength + 40 || local.along < -1600) return null;
  if (local.along < 0 || local.along > 420) return null;

  if (!ac.gearDown && local.along < 350) return "Gear!";
  if (!ac.hookDown && local.along < 280) return "Hook down!";

  const gs = glideslopeErrorDeg(ac, carrier);
  const line = lineupError(ac, carrier);
  const slow = ac.airspeed < 62;
  const fast = ac.airspeed > 78;

  if (local.along < 90 && (gs < -1.6 || local.up < 4.5)) return "Wave off! Wave off!";
  if (gs < -0.7 || slow) return "Power";
  if (gs > 1.15) return "You're high";
  if (line > 4.5) return "Right for lineup";
  if (line < -4.5) return "Left for lineup";
  if (fast && local.along < 250) return "You're fast";
  if (Math.abs(gs) < 0.35 && Math.abs(line) < 2.2) {
    if (local.along < 160) return "Looking good";
    return "Roger ball";
  }
  if (ac.stalled) return "Power! Power!";
  return null;
}

export function shouldWaveOff(ac: AircraftState, carrier: CarrierState): boolean {
  const local = worldToDeck(carrier, ac.position);
  if (local.along > 120 || local.along < 8) return false;
  const gs = glideslopeErrorDeg(ac, carrier);
  const line = Math.abs(lineupError(ac, carrier));
  return gs < -1.55 || local.up < 5.2 || line > 12 || ac.airspeed < 55;
}

export function gradePass(args: {
  kind: PassKind;
  wire: 1 | 2 | 3 | 4 | 0;
  gsErrorAbsAvg: number;
  lineupAbsAvg: number;
  sinkFpm: number;
  crashKind?: string | null;
}): GradeResult {
  const breakdown: { label: string; points: number }[] = [];
  let grade: Grade = "No-Grade";
  let score = 0;
  let remarks = "";

  if (args.kind === "crash") {
    return {
      grade: "Crash",
      wire: 0,
      score: 0,
      remarks: args.crashKind ? `Crash (${args.crashKind})` : "Crash",
      breakdown: [{ label: "Crash", points: 0 }],
    };
  }
  if (args.kind === "wave-off") {
    return {
      grade: "Wave-off",
      wire: 0,
      score: 80,
      remarks: "Paddles waved you off. Take it around.",
      breakdown: [{ label: "Wave-off", points: 80 }],
    };
  }
  if (args.kind === "bolter") {
    return {
      grade: "Bolter",
      wire: 0,
      score: 180,
      remarks: "Bolter! Bolter! Full power!",
      breakdown: [{ label: "Bolter", points: 180 }],
    };
  }
  if (args.kind !== "catch") {
    return {
      grade: "No-Grade",
      wire: 0,
      score: 0,
      remarks: "No grade.",
      breakdown: [{ label: "Incomplete", points: 0 }],
    };
  }

  const wire = args.wire;
  const wirePts = wire === 3 ? 700 : wire === 2 ? 560 : wire === 4 ? 520 : 280;
  breakdown.push({ label: `${wire}-wire`, points: wirePts });
  score += wirePts;

  const gsPts = Math.round(clamp(180 - args.gsErrorAbsAvg * 70, -40, 180));
  breakdown.push({ label: "Glideslope", points: gsPts });
  score += gsPts;

  const linePts = Math.round(clamp(140 - args.lineupAbsAvg * 18, -40, 140));
  breakdown.push({ label: "Lineup", points: linePts });
  score += linePts;

  const sinkPts = args.sinkFpm < 650 ? 80 : args.sinkFpm < 850 ? 40 : 0;
  breakdown.push({ label: "Settle", points: sinkPts });
  score += sinkPts;

  const tight = args.gsErrorAbsAvg < 0.55 && args.lineupAbsAvg < 2.4;
  const okish = args.gsErrorAbsAvg < 0.95 && args.lineupAbsAvg < 4.2;
  const ugly = args.gsErrorAbsAvg > 1.6 || args.lineupAbsAvg > 7 || args.sinkFpm > 1100;

  if (wire === 1 || ugly || args.sinkFpm > 1000) {
    grade = "Cut";
    remarks = wire === 1 ? "Cut pass. One-wire is a close one." : "Cut pass. Too much settle or drift.";
    score = Math.min(score, 520);
  } else if (tight && (wire === 2 || wire === 3 || wire === 4)) {
    grade = "OK";
    remarks = wire === 3 ? "OK 3-wire. That's a trap." : `OK ${wire}-wire.`;
    if (wire === 3) score += 120;
    breakdown.push({ label: "OK bonus", points: wire === 3 ? 120 : 0 });
  } else if (okish) {
    grade = "Fair";
    remarks = `Fair ${wire}-wire. A little off the ball.`;
  } else {
    grade = "No-Grade";
    remarks = "No-grade. Wild deviations in the groove.";
    score = Math.min(score, 400);
  }

  score = Math.max(0, Math.round(score));
  return { grade, wire, score, remarks, breakdown };
}

export function gradeRank(g: Grade): number {
  switch (g) {
    case "OK":
      return 6;
    case "Fair":
      return 5;
    case "No-Grade":
      return 4;
    case "Cut":
      return 3;
    case "Bolter":
      return 2;
    case "Wave-off":
      return 1;
    case "Crash":
      return 0;
    default: {
      const _x: never = g;
      return _x;
    }
  }
}
