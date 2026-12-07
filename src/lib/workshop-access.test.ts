import { describe, expect, it } from "vitest";
import { requireActiveWorkshop, workshopAccessState, SESSION_COMPLETE_MESSAGE, ACCESS_TERMINATED_MESSAGE } from "./workshop-access";

describe("workshop termination", () => {
  it("keeps active, non-revoked attendee access", () => {
    expect(workshopAccessState("active", false)).toBe("active");
    expect(() => requireActiveWorkshop("active")).not.toThrow();
  });
  it("ends all attendee access when the session completes", () => {
    for (const revoked of [false, true]) expect(workshopAccessState("completed", revoked)).toBe("completed");
    expect(() => requireActiveWorkshop("completed")).toThrow(SESSION_COMPLETE_MESSAGE);
  });
  it("blocks an individually terminated attendee while others stay active", () => {
    expect(workshopAccessState("active", true)).toBe("revoked");
    expect(workshopAccessState("active", false)).toBe("active");
    expect(() => requireActiveWorkshop("revoked")).toThrow(ACCESS_TERMINATED_MESSAGE);
  });
  it("does not allow access to archived sessions", () => {
    expect(workshopAccessState("archived", false)).toBe("completed");
  });
});