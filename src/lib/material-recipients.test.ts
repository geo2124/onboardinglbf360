import { describe, expect, it } from "vitest";
import { canReceiveMaterial, canDownloadMaterial, recipientIdsSchema, validateMaterialRecipients } from "./material-recipients";

describe("material recipients", () => {
  for (const kind of ["link", "file", "form"]) {
    it(`${kind} can go to everyone`, () => {
      expect(canReceiveMaterial(null, "a")).toBe(true);
      expect(canReceiveMaterial(null, "b")).toBe(true);
    });
    it(`${kind} can go to one attendee only`, () => {
      expect(canReceiveMaterial(["a"], "a")).toBe(true);
      expect(canReceiveMaterial(["a"], "b")).toBe(false);
    });
    it(`${kind} can go to multiple attendees without exposing it to others`, () => {
      expect(canReceiveMaterial(["a", "b"], "a")).toBe(true);
      expect(canReceiveMaterial(["a", "b"], "b")).toBe(true);
      expect(canReceiveMaterial(["a", "b"], "c")).toBe(false);
    });
  }
  it("rejects empty selections rather than broadcasting", () => {
    expect(recipientIdsSchema.safeParse([]).success).toBe(false);
    expect(() => validateMaterialRecipients([], ["a"])).toThrow("Select at least one");
    expect(canReceiveMaterial([], "a")).toBe(false);
  });
  it("rejects attendees outside the workshop and removes duplicate recipients", () => {
    expect(() => validateMaterialRecipients(["c"], ["a", "b"])).toThrow("belong to this session");
    expect(validateMaterialRecipients(["a", "a", "b"], ["a", "b"])).toEqual(["a", "b"]);
  });
});
describe("file download choices", () => {
  it("allows downloads only when enabled for an intended recipient", () => {
    expect(canDownloadMaterial(true, null, "a")).toBe(true);
    expect(canDownloadMaterial(true, ["a", "b"], "b")).toBe(true);
    expect(canDownloadMaterial(true, ["a"], "b")).toBe(false);
  });
  it("does not offer downloads for view-only files", () => {
    expect(canDownloadMaterial(false, null, "a")).toBe(false);
    expect(canDownloadMaterial(false, ["a"], "a")).toBe(false);
  });
});
