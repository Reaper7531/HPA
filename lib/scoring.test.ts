import { describe, expect, it } from "vitest";
import { balance, grade, level, scorePillar } from "./scoring";

describe("potential scoring", () => {
  it("decays the baseline over thirty days and adds activity", () => {
    expect(scorePillar({ pillar: "health", assessment: 60, assessmentDate: new Date("2026-12-01"), now: new Date("2026-12-16"), completions: [{ impact: 3, completedAt: "2026-12-16" }] })).toBe(35);
  });
  it("uses completion rate for focus", () => {
    expect(scorePillar({ pillar: "focus", assessment: 0, assessmentDate: new Date(), now: new Date(), completions: [{ impact: 3, completedAt: new Date().toISOString() }], createdOrDueCount: 2 })).toBe(28);
  });
  it("maps grades and levels", () => { expect([grade(19), grade(20), grade(80)]).toEqual(["E", "D", "A"]); expect(level(40)).toBe(3); });
  it("rewards an even profile", () => { expect(balance([50, 50, 50, 50, 50, 50])).toBe(100); });
});
