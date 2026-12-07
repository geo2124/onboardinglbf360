import { describe, expect, it } from "vitest";
import { clubAudienceSchema, requireClubDivisions, clubAudienceLabel } from "./session-audience";
import { attendanceTotals } from "./attendance-totals";

describe("club workshop targeting", () => {
  it("supports either gender and independent multiple divisions", () => {
    expect(() => requireClubDivisions("clubs", ["D1", "D2"], ["D1"])).not.toThrow();
    expect(() => requireClubDivisions("clubs", [], ["D1"])).not.toThrow();
    expect(clubAudienceLabel(["D1", "D2"], ["D1"])).toBe("Men: D1, D2 • Women: D1");
  });
  it("requires a division for club sessions but not employee sessions", () => {
    expect(() => requireClubDivisions("clubs", [], [])).toThrow("at least one");
    expect(() => requireClubDivisions("employees", [], [])).not.toThrow();
  });
  it("deduplicates division choices independently", () => {
    expect(clubAudienceSchema.parse({ menDivisions: ["D1", "D1"], womenDivisions: ["D1"] })).toEqual({ menDivisions: ["D1"], womenDivisions: ["D1"] });
  });
  it("rejects divisions outside the gender-specific ranges", () => {
    expect(clubAudienceSchema.safeParse({ menDivisions: ["D6"] }).success).toBe(false);
    expect(clubAudienceSchema.safeParse({ womenDivisions: ["D4"] }).success).toBe(false);
    expect(clubAudienceSchema.safeParse({ menDivisions: ["D5"], womenDivisions: ["D3"] }).success).toBe(true);
  });
});
describe("shared attendance totals", () => {
  it("counts total, present and absent while keeping pending and early departures separate", () => {
    expect(attendanceTotals([{ attendance_status: "present", presence_confirmed: true }, { attendance_status: "present" }, { attendance_status: "absent", presence_confirmed: true }, { attendance_status: "pending" }, { attendance_status: "left_early", presence_confirmed: true }])).toEqual({ total: 5, present: 2, absent: 1, pending: 1, leftEarly: 1, confirmed: 3 });
  });
  it("returns zero totals for an empty workshop", () => {
    expect(attendanceTotals([])).toEqual({ total: 0, present: 0, absent: 0, pending: 0, leftEarly: 0, confirmed: 0 });
  });
});