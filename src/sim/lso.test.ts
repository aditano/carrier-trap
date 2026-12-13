import { describe, expect, it } from "vitest";
import { gradePass, gradeRank } from "./lso";

describe("LSO grading", () => {
  it("awards OK 3-wire as the best trap", () => {
    const result = gradePass({
      kind: "catch",
      wire: 3,
      gsErrorAbsAvg: 0.25,
      lineupAbsAvg: 0.8,
      sinkFpm: 520,
    });
    expect(result.grade).toBe("OK");
    expect(result.wire).toBe(3);
    expect(result.score).toBeGreaterThan(900);
  });

  it("grades a slightly sloppy 2-wire as Fair", () => {
    const result = gradePass({
      kind: "catch",
      wire: 2,
      gsErrorAbsAvg: 0.8,
      lineupAbsAvg: 3.5,
      sinkFpm: 700,
    });
    expect(result.grade).toBe("Fair");
  });

  it("issues No-Grade for large groove deviations", () => {
    const result = gradePass({
      kind: "catch",
      wire: 4,
      gsErrorAbsAvg: 1.25,
      lineupAbsAvg: 5.4,
      sinkFpm: 620,
    });
    expect(result.grade).toBe("No-Grade");
  });

  it("cuts a one-wire", () => {
    const result = gradePass({
      kind: "catch",
      wire: 1,
      gsErrorAbsAvg: 0.4,
      lineupAbsAvg: 1.2,
      sinkFpm: 500,
    });
    expect(result.grade).toBe("Cut");
  });

  it("grades a bolter and a wave-off", () => {
    expect(
      gradePass({
        kind: "bolter",
        wire: 0,
        gsErrorAbsAvg: 0.4,
        lineupAbsAvg: 1,
        sinkFpm: 400,
      }).grade,
    ).toBe("Bolter");
    expect(
      gradePass({
        kind: "wave-off",
        wire: 0,
        gsErrorAbsAvg: 2,
        lineupAbsAvg: 1,
        sinkFpm: 200,
      }).grade,
    ).toBe("Wave-off");
  });

  it("ranks OK above Fair above Bolter above Crash", () => {
    expect(gradeRank("OK")).toBeGreaterThan(gradeRank("Fair"));
    expect(gradeRank("Fair")).toBeGreaterThan(gradeRank("Bolter"));
    expect(gradeRank("Bolter")).toBeGreaterThan(gradeRank("Crash"));
  });

  it("scores a crash as zero", () => {
    const result = gradePass({
      kind: "crash",
      wire: 0,
      gsErrorAbsAvg: 0,
      lineupAbsAvg: 0,
      sinkFpm: 2000,
      crashKind: "ramp",
    });
    expect(result.grade).toBe("Crash");
    expect(result.score).toBe(0);
  });
});
