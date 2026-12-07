import { describe, expect, it } from "vitest";
import { groupRecipients, matchesGroup, materialMatchesGroup } from "./attendee-groups";
import { canReceiveMaterial } from "./material-recipients";

const attendees = [{ id: "employee", attendee_group: "employees" }, { id: "club-one", attendee_group: "clubs" }, { id: "club-two", attendee_group: "clubs" }];
describe("hybrid workshop groups", () => {
  it("selects only the chosen group for links, files, and forms", () => {
    for (const material of ["links", "files", "forms"]) {
      const ids = groupRecipients(attendees, "clubs");
      expect(ids, material).toEqual(["club-one", "club-two"]);
      expect(canReceiveMaterial(ids, "employee"), material).toBe(false);
      expect(canReceiveMaterial(ids, "club-one"), material).toBe(true);
    }
  });
  it("filters attendee groups independently of the club session audience", () => {
    expect(attendees.filter((a) => matchesGroup(a, "employees"))).toEqual([attendees[0]]);
    expect(attendees.filter((a) => matchesGroup(a, "all"))).toHaveLength(3);
  });
  it("shows broadcast materials in both groups and hides other-group materials", () => {
    expect(materialMatchesGroup(null, attendees, "employees")).toBe(true);
    expect(materialMatchesGroup(null, attendees, "clubs")).toBe(true);
    expect(materialMatchesGroup(["club-one"], attendees, "employees")).toBe(false);
    expect(materialMatchesGroup(["employee"], attendees, "employees")).toBe(true);
    expect(materialMatchesGroup(["employee", "club-one"], attendees, "clubs")).toBe(true);
  });
  it("does not turn an empty group into a broadcast", () => {
    expect(groupRecipients([], "employees")).toEqual([]);
    expect(canReceiveMaterial([], "employee")).toBe(false);
  });
});